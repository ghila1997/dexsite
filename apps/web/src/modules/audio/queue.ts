export type PendingNote = {
  /** Generato sul telefono: un nuovo tentativo non crea duplicati. */
  id: string;
  ownerId: string;
  inspectionId: string;
  blob: Blob;
  mime: string;
  durationMs: number;
  createdAt: number;
  attempts: number;
  /** Registrazione rapida: il sopralluogo (id nato sul telefono) va creato prima del vocale, senza cliente. */
  createInspection?: boolean;
};

/** Cio' che sta in una coda del telefono: vocali e foto. */
export type Queued = { id: string; createdAt: number; attempts: number };

/** Dove vocali e foto restano finche' l'invio non e' confermato (nel browser: IndexedDB). */
export interface QueueStore<T extends Queued> {
  put(item: T): Promise<void>;
  getAll(): Promise<T[]>;
  remove(id: string): Promise<void>;
}

export type NoteStore = QueueStore<PendingNote>;

export type FlushResult = { sent: string[]; failed: string[] };

/**
 * Crea la funzione che svuota la coda: invia i vocali in ordine di registrazione,
 * toglie dalla coda solo quelli confermati, tiene gli altri. Se e' gia' in corso,
 * restituisce lo stesso risultato invece di partire una seconda volta.
 */
/**
 * La coda nel database nuovo, più quella rimasta nel database col nome di prima del rebrand.
 * Si scrive solo nel nuovo; si legge e si toglie da tutti e due, così quella vecchia si svuota
 * man mano che i vocali partono, senza copiarli (copiare rischierebbe di perderli).
 * Se la vecchia non si legge (non c'è, o il browser la rifiuta) vale vuota.
 */
export function withLegacy<T extends Queued>(current: QueueStore<T>, legacy: QueueStore<T>): QueueStore<T> {
  return {
    put: (item) => current.put(item),
    getAll: async () => {
      const [fresh, old] = await Promise.all([current.getAll(), legacy.getAll().catch(() => [] as T[])]);
      const seen = new Set(fresh.map((x) => x.id));
      return [...fresh, ...old.filter((x) => !seen.has(x.id))];
    },
    remove: async (id) => {
      await current.remove(id);
      await legacy.remove(id).catch(() => undefined);
    },
  };
}

export function createFlusher<T extends Queued>(store: QueueStore<T>, upload: (item: T) => Promise<void>): () => Promise<FlushResult> {
  let running: Promise<FlushResult> | null = null;

  async function run(): Promise<FlushResult> {
    const result: FlushResult = { sent: [], failed: [] };
    const notes = (await store.getAll()).sort((a, b) => a.createdAt - b.createdAt);
    for (const note of notes) {
      try {
        await upload(note);
        await store.remove(note.id);
        result.sent.push(note.id);
      } catch {
        await store.put({ ...note, attempts: note.attempts + 1 });
        result.failed.push(note.id);
      }
    }
    return result;
  }

  return () => {
    if (!running) {
      running = run().finally(() => {
        running = null;
      });
    }
    return running;
  };
}
