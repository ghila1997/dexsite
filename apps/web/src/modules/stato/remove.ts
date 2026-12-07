import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { removedKey } from "@/modules/documento/merge";
import type { Zone } from "@/modules/documento/types";

type Db = SupabaseClient<Database>;

/**
 * Eliminazioni. Ordine sempre uguale: prima i file audio e le foto (cosi' non restano file orfani
 * se qualcosa va storto dopo), poi le righe; i figli (vocali, voci, preventivo) vanno via a cascata nel database.
 * Ogni funzione lancia un errore in italiano, pronto da mostrare.
 */

const AUDIO_ERROR = "Impossibile togliere i file audio. Controlla la connessione e riprova.";
const PHOTO_ERROR = "Impossibile togliere le foto. Controlla la connessione e riprova.";
const DB_ERROR = "Impossibile eliminare. Controlla la connessione e riprova.";

async function idsOf(query: PromiseLike<{ data: { id: string }[] | null; error: unknown }>): Promise<string[]> {
  const { data, error } = await query;
  if (error) throw new Error(DB_ERROR);
  return (data ?? []).map((r) => r.id);
}

async function audioPathsOf(db: Db, inspectionIds: string[]): Promise<string[]> {
  if (inspectionIds.length === 0) return [];
  const { data, error } = await db.from("voice_notes").select("storage_path").in("inspection_id", inspectionIds);
  if (error) throw new Error(DB_ERROR);
  return (data ?? []).map((n) => n.storage_path);
}

async function removeAudio(db: Db, paths: string[]): Promise<void> {
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await db.storage.from("audio").remove(paths.slice(i, i + 100));
    if (error) throw new Error(AUDIO_ERROR);
  }
}

/** Le foto dei sopralluoghi: i file vanno tolti prima, le righe spariscono a cascata. */
async function removePhotos(db: Db, inspectionIds: string[]): Promise<void> {
  if (inspectionIds.length === 0) return;
  const { data, error } = await db.from("inspection_photos").select("storage_path").in("inspection_id", inspectionIds);
  if (error) throw new Error(DB_ERROR);
  const paths = (data ?? []).map((p) => p.storage_path);
  for (let i = 0; i < paths.length; i += 100) {
    const { error: err } = await db.storage.from("photos").remove(paths.slice(i, i + 100));
    if (err) throw new Error(PHOTO_ERROR);
  }
}

/** Tutti i file dei sopralluoghi: audio e foto. */
async function removeFiles(db: Db, inspectionIds: string[]): Promise<void> {
  await removeAudio(db, await audioPathsOf(db, inspectionIds));
  await removePhotos(db, inspectionIds);
}

async function deleteRow(db: Db, table: "clients" | "sites" | "inspections" | "voice_notes" | "inspection_items", id: string) {
  const { data, error } = await db.from(table).delete().eq("id", id).select("id");
  if (error || !data || data.length !== 1) throw new Error(DB_ERROR);
}

async function inspectionsOfSites(db: Db, siteIds: string[]): Promise<string[]> {
  if (siteIds.length === 0) return [];
  return idsOf(db.from("inspections").select("id").in("site_id", siteIds));
}

/** Elimina un sopralluogo con vocali, audio, voci e preventivo. Restituisce gli id eliminati. */
export async function deleteInspection(db: Db, inspectionId: string): Promise<string[]> {
  await removeFiles(db, [inspectionId]);
  await deleteRow(db, "inspections", inspectionId);
  return [inspectionId];
}

/** Elimina un cantiere con tutti i suoi sopralluoghi. Restituisce i sopralluoghi eliminati. */
export async function deleteSite(db: Db, siteId: string): Promise<string[]> {
  const inspections = await inspectionsOfSites(db, [siteId]);
  await removeFiles(db, inspections);
  await deleteRow(db, "sites", siteId);
  return inspections;
}

/** Elimina un cliente con cantieri, sopralluoghi e audio. Restituisce i sopralluoghi eliminati. */
export async function deleteClient(db: Db, clientId: string): Promise<string[]> {
  const sites = await idsOf(db.from("sites").select("id").eq("client_id", clientId));
  const inspections = await inspectionsOfSites(db, sites);
  await removeFiles(db, inspections);
  await deleteRow(db, "clients", clientId);
  return inspections;
}

/**
 * Elimina un vocale: audio, trascrizione e le voci nate da lui che nessuno ha toccato.
 * Le voci corrette a mano restano (perdono solo il riferimento al vocale).
 */
export async function deleteVoiceNote(db: Db, noteId: string): Promise<void> {
  const { data: note, error } = await db.from("voice_notes").select("storage_path").eq("id", noteId).maybeSingle();
  if (error || !note) throw new Error(DB_ERROR);
  const { error: itemsError } = await db.from("inspection_items").delete().eq("source_note_id", noteId).eq("touched", false);
  if (itemsError) throw new Error(DB_ERROR);
  await removeAudio(db, [note.storage_path]);
  await deleteRow(db, "voice_notes", noteId);
}

/** Elimina una voce e se la ricorda: se ne riparli in un vocale, l'AI non la ricrea. */
export async function deleteItem(db: Db, item: { id: string; inspectionId: string; zone: Zone; title: string }): Promise<void> {
  const { error } = await db
    .from("removed_items")
    .insert({ inspection_id: item.inspectionId, title_key: removedKey(item.zone, item.title) });
  if (error) throw new Error(DB_ERROR);
  await deleteRow(db, "inspection_items", item.id);
}

/** Riapre un sopralluogo chiuso. */
export async function reopenInspection(db: Db, inspectionId: string): Promise<void> {
  const { data, error } = await db.rpc("reopen_inspection", { p_id: inspectionId });
  if (error || data !== true) throw new Error("Impossibile riaprire. Riprova.");
}

// ===== Cosa sparisce: il testo della conferma =====

export type InspectionSummary = { notes: number; items: number; tasks: number; context: number; photos?: number; quoteSent: boolean };
export type VoiceNoteSummary = { removed: number; kept: string[] };
export type ParentSummary = { sites: number; inspections: number; notes: number };

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function inspectionLines(s: InspectionSummary): string[] {
  const lines: string[] = [];
  if (s.notes > 0) lines.push(`${plural(s.notes, "vocale", "vocali")}, con audio e trascrizioni`);
  if (s.photos) lines.push(plural(s.photos, "foto", "foto"));
  const parts = [
    s.items > 0 ? plural(s.items, "riga", "righe") : null,
    s.tasks > 0 ? plural(s.tasks, "attività", "attività") : null,
    s.context > 0 ? plural(s.context, "nota", "note") : null,
  ].filter(Boolean);
  if (parts.length > 0) lines.push(parts.join(", "));
  lines.push(s.quoteSent ? "Il preventivo, già inviato al cliente" : "Il preventivo");
  return lines;
}

export function voiceNoteLines(s: VoiceNoteSummary): string[] {
  const lines = ["Audio e trascrizione"];
  if (s.removed > 0) lines.push(`${plural(s.removed, "riga generata", "righe generate")} da questo vocale`);
  for (const title of s.kept.slice(0, 3)) lines.push(`«${title}» resta: modificata a mano`);
  if (s.kept.length > 3) lines.push(`Restano anche altre ${s.kept.length - 3} righe modificate a mano`);
  return lines;
}

export function parentLines(s: ParentSummary, withSites: boolean): string[] {
  const lines: string[] = [];
  if (withSites && s.sites > 0) lines.push(plural(s.sites, "cantiere", "cantieri"));
  if (s.inspections > 0) lines.push(`${plural(s.inspections, "sopralluogo", "sopralluoghi")} con righe e preventivi`);
  if (s.notes > 0) lines.push(`${plural(s.notes, "vocale", "vocali")}, con audio`);
  if (lines.length === 0) lines.push("Solo l'anagrafica (nessun sopralluogo)");
  return lines;
}

async function count(query: PromiseLike<{ count: number | null; error: unknown }>): Promise<number> {
  const { count: n, error } = await query;
  if (error) throw new Error(DB_ERROR);
  return n ?? 0;
}

export async function summarizeInspection(db: Db, inspectionId: string): Promise<InspectionSummary> {
  const [notes, photos, items, quote] = await Promise.all([
    count(db.from("voice_notes").select("id", { count: "exact", head: true }).eq("inspection_id", inspectionId)),
    count(db.from("inspection_photos").select("id", { count: "exact", head: true }).eq("inspection_id", inspectionId)),
    db.from("inspection_items").select("zone").eq("inspection_id", inspectionId),
    db.from("quotes").select("status").eq("inspection_id", inspectionId).maybeSingle(),
  ]);
  if (items.error) throw new Error(DB_ERROR);
  const zones = (items.data ?? []).map((r) => r.zone);
  // Inviato, accettato o perso: il cliente l'ha gia' ricevuto.
  const sent = !!quote.data && quote.data.status !== "draft";
  return {
    notes,
    photos,
    items: zones.filter((z) => z === "items").length,
    tasks: zones.filter((z) => z === "tasks").length,
    context: zones.filter((z) => z === "context").length,
    quoteSent: sent,
  };
}

export async function summarizeVoiceNote(db: Db, noteId: string): Promise<VoiceNoteSummary> {
  const { data, error } = await db.from("inspection_items").select("title, touched").eq("source_note_id", noteId);
  if (error) throw new Error(DB_ERROR);
  const rows = data ?? [];
  return { removed: rows.filter((r) => !r.touched).length, kept: rows.filter((r) => r.touched).map((r) => r.title) };
}

export async function summarizeSites(db: Db, siteIds: string[]): Promise<ParentSummary> {
  const inspections = await inspectionsOfSites(db, siteIds);
  const notes =
    inspections.length === 0
      ? 0
      : await count(db.from("voice_notes").select("id", { count: "exact", head: true }).in("inspection_id", inspections));
  return { sites: siteIds.length, inspections: inspections.length, notes };
}

export async function summarizeClient(db: Db, clientId: string): Promise<ParentSummary> {
  const sites = await idsOf(db.from("sites").select("id").eq("client_id", clientId));
  return summarizeSites(db, sites);
}
