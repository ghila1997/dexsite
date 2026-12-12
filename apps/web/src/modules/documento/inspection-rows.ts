import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { ensureQuote, PROFILE_QUOTE_DEFAULTS } from "@/modules/preventivo/ensure";
import { PROFILE_PRICING } from "@/modules/preventivo/settings";
import { parseHint } from "@/modules/stato/hint";

type Db = SupabaseClient<Database>;

export const INSPECTION_SELECT =
  "id, client_id, address, lat, lng, location_accuracy, status, started_at, closed_at, client_hint, title, labor_total_qty, labor_total_unit, labor_total_price, labor_seen_hours, labor_seen_days, clients(id, name, address, tax_code, vat_number)";
export const NOTE_SELECT = "id, storage_path, duration_ms, created_at, status, error, transcript";
export const PHOTO_SELECT = "id, item_id, storage_path, created_at";
export const SCHEDA_PROFILE_SELECT = `${PROFILE_PRICING}, ${PROFILE_QUOTE_DEFAULTS}, business_name, address, vat_number, phone`;
export const HINT_CLIENTS_SELECT = "id, name, address, created_at, inspections(address, started_at)";

async function load(db: Db, id: string) {
  const [inspection, notes, items, profile, quote, photos] = await Promise.all([
    db.from("inspections").select(INSPECTION_SELECT).eq("id", id).maybeSingle(),
    db.from("voice_notes").select(NOTE_SELECT).eq("inspection_id", id).order("created_at", { ascending: true }),
    db.from("inspection_items").select("*").eq("inspection_id", id).order("sort_order", { ascending: true }),
    db.from("profiles").select(SCHEDA_PROFILE_SELECT).maybeSingle(),
    db.from("quotes").select("*").eq("inspection_id", id).maybeSingle(),
    db.from("inspection_photos").select(PHOTO_SELECT).eq("inspection_id", id).order("created_at", { ascending: true }),
  ]);
  for (const r of [inspection, notes, items, profile, quote, photos]) if (r.error) throw r.error;
  return { inspection: inspection.data, notes: notes.data ?? [], items: items.data ?? [], profile: profile.data, quote: quote.data, photos: photos.data ?? [] };
}

/** Le righe del database della scheda di un sopralluogo. `null` se non esiste (eliminato, o di un altro account). */
export type InspectionRows = NonNullable<Awaited<ReturnType<typeof fetchInspectionRows>>>;

/**
 * Tutto quello che serve alla scheda del sopralluogo in un giro (richieste in parallelo), sul telefono o sul server.
 * Solo letture: si usa anche per preparare le schede in anticipo, che non devono creare niente.
 * Il preventivo puo' mancare (sopralluogo mai aperto): lo crea `withQuote` quando la scheda si apre davvero.
 * Se il sopralluogo non ha cliente ma il vocale ne ha detto uno, si leggono anche i clienti per proporlo.
 */
export async function fetchInspectionRows(db: Db, id: string) {
  const r = await load(db, id);
  if (!r.inspection) return null;
  let hintClients: { id: string; name: string; address: string | null; created_at: string; inspections: { address: string | null; started_at: string }[] }[] = [];
  if (!r.inspection.clients && parseHint(r.inspection.client_hint)) {
    const { data, error } = await db.from("clients").select(HINT_CLIENTS_SELECT);
    if (error) throw error;
    hintClients = data ?? [];
  }
  return { ...r, inspection: r.inspection, hintClients };
}

/**
 * Il preventivo nasce alla prima apertura della scheda (ensureQuote: due aperture insieme non ne creano due),
 * con IVA, condizioni e vista dei prezzi copiati dal profilo.
 */
export async function withQuote(db: Db, rows: InspectionRows): Promise<InspectionRows & { quote: NonNullable<InspectionRows["quote"]> }> {
  const quote = await ensureQuote(db, rows.inspection.id, rows.quote, rows.profile);
  if (!quote) throw new Error("Preventivo non disponibile");
  return { ...rows, quote };
}

/** I file di una scheda di cui servono i link temporanei: audio dei vocali e foto. */
export function mediaPaths(rows: Pick<InspectionRows, "notes" | "photos">): { audio: string[]; photos: string[] } {
  return { audio: rows.notes.map((n) => n.storage_path), photos: rows.photos.map((p) => p.storage_path) };
}

/** Link temporanei (bucket privati): audio 10 minuti, foto un'ora. Da path a link. */
export async function signMedia(db: Db, paths: { audio: string[]; photos: string[] }) {
  const [a, p] = await Promise.all([
    paths.audio.length ? db.storage.from("audio").createSignedUrls(paths.audio, 600) : Promise.resolve({ data: [] }),
    paths.photos.length ? db.storage.from("photos").createSignedUrls(paths.photos, 3600) : Promise.resolve({ data: [] }),
  ]);
  const toMap = (list: { path: string | null; signedUrl: string | null }[] | null) =>
    Object.fromEntries((list ?? []).flatMap((s) => (s.path && s.signedUrl ? [[s.path, s.signedUrl]] : [])));
  return { audio: toMap(a.data) as Record<string, string>, photos: toMap(p.data) as Record<string, string> };
}
