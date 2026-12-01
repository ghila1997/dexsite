import type { NoteStore, PendingNote } from "./queue";

const DB_NAME = "cantiere";
const STORE = "pending-notes";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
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

/** Coda persistente nel telefono: i vocali sopravvivono a rete assente e a chiusura dell'app. */
export const idbNoteStore: NoteStore = {
  put: async (note: PendingNote) => void (await run("readwrite", (s) => s.put(note))),
  getAll: () => run("readonly", (s) => s.getAll() as IDBRequest<PendingNote[]>),
  remove: async (id: string) => void (await run("readwrite", (s) => s.delete(id))),
};
