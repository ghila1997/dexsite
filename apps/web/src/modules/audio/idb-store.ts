import type { PendingNote, Queued, QueueStore } from "./queue";

const DB_NAME = "cantiere";
/** Versione 2: aggiunta la coda delle foto. */
const STORES = ["pending-notes", "pending-photos"] as const;
type StoreName = (typeof STORES)[number];

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 2);
    req.onupgradeneeded = () => {
      for (const name of STORES) if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(storeName: StoreName, mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const req = fn(tx.objectStore(storeName));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Una coda persistente nel telefono: sopravvive a rete assente e a chiusura dell'app. */
export function idbStore<T extends Queued>(name: StoreName): QueueStore<T> {
  return {
    put: async (item: T) => void (await run(name, "readwrite", (s) => s.put(item))),
    getAll: () => run(name, "readonly", (s) => s.getAll() as IDBRequest<T[]>),
    remove: async (id: string) => void (await run(name, "readwrite", (s) => s.delete(id))),
  };
}

/** I vocali registrati e non ancora inviati. */
export const idbNoteStore = idbStore<PendingNote>("pending-notes");
