import { type PendingNote, type Queued, type QueueStore, withLegacy } from "./queue";

const DB_NAME = "dexsite";
/** Il nome di prima del rebrand: si legge ancora finché si svuota (vedi `withLegacy`), mai creato da capo. */
const LEGACY_DB_NAME = "cantiere";
/** Versione 2: aggiunta la coda delle foto. */
const STORES = ["pending-notes", "pending-photos"] as const;
type StoreName = (typeof STORES)[number];

function openDb(dbName: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, 2);
    req.onupgradeneeded = (e) => {
      // Il database vecchio non esiste su questo telefono: annullare non lo crea vuoto.
      if (dbName === LEGACY_DB_NAME && e.oldVersion === 0) {
        req.transaction?.abort();
        return;
      }
      for (const name of STORES) if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(dbName: string, storeName: StoreName, mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb(dbName);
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

function rawStore<T extends Queued>(dbName: string, name: StoreName): QueueStore<T> {
  return {
    put: async (item: T) => void (await run(dbName, name, "readwrite", (s) => s.put(item))),
    getAll: () => run(dbName, name, "readonly", (s) => s.getAll() as IDBRequest<T[]>),
    remove: async (id: string) => void (await run(dbName, name, "readwrite", (s) => s.delete(id))),
  };
}

/** Una coda persistente nel telefono: sopravvive a rete assente e a chiusura dell'app. */
export function idbStore<T extends Queued>(name: StoreName): QueueStore<T> {
  return withLegacy(rawStore<T>(DB_NAME, name), rawStore<T>(LEGACY_DB_NAME, name));
}

/** I vocali registrati e non ancora inviati. */
export const idbNoteStore = idbStore<PendingNote>("pending-notes");
