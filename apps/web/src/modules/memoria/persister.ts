import type { PersistedClient, Persister } from "@tanstack/react-query-persist-client";

/** Dove si salva la memoria: IndexedDB nel telefono, una cosa in memoria nei test. */
export type CacheBackend = {
  get: () => Promise<unknown>;
  set: (value: StoredCache) => Promise<void>;
  del: () => Promise<void>;
};

/** Cosa si salva: la memoria e di chi e'. */
export type StoredCache = { userId: string; client: PersistedClient };

function isStored(v: unknown): v is StoredCache {
  return typeof v === "object" && v !== null && typeof (v as StoredCache).userId === "string" && "client" in v;
}

/**
 * La memoria dei dati salvata nel telefono, legata all'account che l'ha scritta.
 * Se chi e' entrato adesso non e' chi l'ha scritta (o nessuno e' entrato) non si mostra e si cancella:
 * i dati di un account non compaiono mai, neanche per un istante, a un altro account sullo stesso telefono.
 */
export function userPersister(backend: CacheBackend, currentUserId: () => Promise<string | null>): Persister {
  let owner: string | null = null;
  return {
    async restoreClient() {
      owner = await currentUserId();
      const saved = await backend.get().catch(() => undefined);
      if (!isStored(saved)) return undefined;
      if (!owner || saved.userId !== owner) {
        await backend.del().catch(() => undefined);
        return undefined;
      }
      return saved.client;
    },
    async persistClient(client) {
      // Senza un account noto non si salva niente.
      if (!owner) owner = await currentUserId();
      if (!owner) return;
      await backend.set({ userId: owner, client }).catch(() => undefined);
    },
    async removeClient() {
      owner = null;
      await backend.del().catch(() => undefined);
    },
  };
}
