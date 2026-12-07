"use client";

import { forgetPhotos } from "@/modules/foto/sync";
import { idbNoteStore } from "./idb-store";

/** Toglie dalla coda del telefono i vocali (e le foto) di sopralluoghi eliminati: non vanno piu' inviati. */
export async function forgetPending(inspectionIds: string[]): Promise<void> {
  if (inspectionIds.length === 0) return;
  await forgetPhotos(inspectionIds);
  try {
    const ids = new Set(inspectionIds);
    const all = await idbNoteStore.getAll();
    await Promise.all(all.filter((n) => ids.has(n.inspectionId)).map((n) => idbNoteStore.remove(n.id)));
  } catch {
    // Coda non leggibile (es. navigazione privata): il vocale fallira' l'invio e restera' in coda.
  }
}
