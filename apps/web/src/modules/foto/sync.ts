"use client";

import { createClient } from "@/lib/supabase/browser";
import { idbStore } from "@/modules/audio/idb-store";
import { createFlusher, type FlushResult } from "@/modules/audio/queue";
import type { PendingPhoto } from "./types";
import { uploadPhoto } from "./upload";

/** Coda delle foto nel telefono, come quella dei vocali: parte appena c'e' rete. */
export const photoStore = idbStore<PendingPhoto>("pending-photos");

const flusher = createFlusher(photoStore, (p) => uploadPhoto(createClient(), p));

/** Invia le foto in coda (una sola volta alla volta, in ordine di scatto). */
export function syncPhotos(): Promise<FlushResult> {
  return flusher();
}

/** Le foto di un sopralluogo ancora nel telefono. */
export async function pendingPhotos(inspectionId: string): Promise<PendingPhoto[]> {
  try {
    return (await photoStore.getAll()).filter((p) => p.inspectionId === inspectionId).sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

/** Toglie dalla coda le foto di sopralluoghi eliminati: non vanno piu' inviate. */
export async function forgetPhotos(inspectionIds: string[]): Promise<void> {
  if (inspectionIds.length === 0) return;
  try {
    const ids = new Set(inspectionIds);
    const all = await photoStore.getAll();
    await Promise.all(all.filter((p) => ids.has(p.inspectionId)).map((p) => photoStore.remove(p.id)));
  } catch {
    // Coda non leggibile: la foto fallira' l'invio e restera' in coda.
  }
}
