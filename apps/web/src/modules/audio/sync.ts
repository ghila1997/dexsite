"use client";

import { createClient } from "@/lib/supabase/browser";
import { requestProcessing } from "@/modules/documento/process-client";
import { idbNoteStore } from "./idb-store";
import { createFlusher, type FlushResult } from "./queue";
import { uploadVoiceNote } from "./upload";

/** Una sola coda per tutta l'app: sopralluogo e microfono della barra non inviano mai due volte insieme. */
const flusher = createFlusher(idbNoteStore, (note) => uploadVoiceNote(createClient(), note));

/** Invia cio' che e' in coda e avvia l'elaborazione dei vocali arrivati (in ordine). */
export async function syncNotes(onProcessed?: () => void): Promise<FlushResult> {
  const result = await flusher();
  if (result.sent.length > 0) void requestProcessing(result.sent).then(() => onProcessed?.());
  return result;
}

export async function pendingCount(inspectionId?: string): Promise<number> {
  try {
    const all = await idbNoteStore.getAll();
    return inspectionId ? all.filter((n) => n.inspectionId === inspectionId).length : all.length;
  } catch {
    return 0;
  }
}
