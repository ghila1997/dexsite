import type { CacheBackend, StoredCache } from "./persister";

/** Un database a parte da quello della coda dei vocali ("cantiere"): cancellarlo non tocca mai i vocali da inviare. */
const DB_NAME = "dexsite-memoria";
const STORE = "cache";
const KEY = "client";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const idbBackend: CacheBackend = {
  get: () => run("readonly", (s) => s.get(KEY)),
  set: async (value: StoredCache) => void (await run("readwrite", (s) => s.put(value, KEY))),
  del: async () => void (await run("readwrite", (s) => s.delete(KEY))),
};
