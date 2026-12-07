import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { isAlreadyExists } from "@/modules/audio/upload";
import type { PendingPhoto } from "./types";

/** {owner_id}/{sopralluogo}/{foto}.jpg: la prima cartella e' quella che la RLS controlla. */
export function photoPath(p: Pick<PendingPhoto, "id" | "ownerId" | "inspectionId">): string {
  return `${p.ownerId}/${p.inspectionId}/${p.id}.jpg`;
}

/**
 * Carica il file e registra la foto. Sicuro da ripetere (stesso id). Se nel frattempo la voce e' stata eliminata,
 * la foto resta del sopralluogo invece di bloccare la coda.
 */
export async function uploadPhoto(supabase: SupabaseClient<Database>, p: PendingPhoto): Promise<void> {
  const path = photoPath(p);
  const { error: fileError } = await supabase.storage.from("photos").upload(path, p.blob, { contentType: "image/jpeg", upsert: false });
  if (fileError && !isAlreadyExists(fileError)) throw fileError;

  const row = { id: p.id, inspection_id: p.inspectionId, item_id: p.itemId, storage_path: path, size_bytes: p.blob.size };
  let { error } = await supabase.from("inspection_photos").insert(row);
  // 23503 = la voce non c'e' piu'.
  if (error?.code === "23503" && p.itemId) ({ error } = await supabase.from("inspection_photos").insert({ ...row, item_id: null }));
  // 23505 = riga gia' presente (tentativo precedente riuscito a meta').
  if (error && error.code !== "23505") throw error;
}
