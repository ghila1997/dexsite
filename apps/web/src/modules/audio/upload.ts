import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { baseMime, extensionFor } from "./mime";
import type { PendingNote } from "./queue";

type StorageErrorLike = { statusCode?: string | number; message?: string } | null;

/** Il file e' gia' su Storage (un invio precedente era arrivato a meta'): non e' un errore. */
export function isAlreadyExists(error: StorageErrorLike): boolean {
  if (!error) return false;
  return String(error.statusCode) === "409" || /already exists/i.test(error.message ?? "");
}

/** {owner_id}/{sopralluogo}/{vocale}.{estensione}: la prima cartella e' quella che la RLS controlla. */
export function storagePathFor(n: Pick<PendingNote, "id" | "ownerId" | "inspectionId" | "mime">): string {
  return `${n.ownerId}/${n.inspectionId}/${n.id}.${extensionFor(n.mime)}`;
}

/**
 * Carica il file e registra il vocale. Sicuro da ripetere: se il file o la riga
 * esistono gia' (stesso id) li considera fatti. Lancia solo per errori veri.
 */
export async function uploadVoiceNote(supabase: SupabaseClient<Database>, note: PendingNote): Promise<void> {
  if (note.createInspection) {
    // Sopralluogo "Da assegnare": stesso id a ogni tentativo, quindi mai doppio.
    const { error } = await supabase.from("inspections").insert({ id: note.inspectionId, site_id: null });
    if (error && error.code !== "23505") throw error;
  }

  const path = storagePathFor(note);

  const { error: fileError } = await supabase.storage
    .from("audio")
    .upload(path, note.blob, { contentType: baseMime(note.mime), upsert: false });
  if (fileError && !isAlreadyExists(fileError)) throw fileError;

  const { error: rowError } = await supabase.from("voice_notes").insert({
    id: note.id,
    inspection_id: note.inspectionId,
    storage_path: path,
    mime_type: baseMime(note.mime),
    duration_ms: note.durationMs,
    size_bytes: note.blob.size,
  });
  // 23505 = riga gia' presente (tentativo precedente riuscito a meta').
  if (rowError && rowError.code !== "23505") throw rowError;
}
