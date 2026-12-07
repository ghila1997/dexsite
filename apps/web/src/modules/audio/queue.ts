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
  /** Registrazione rapida: il sopralluogo (id nato sul telefono) va creato prima del vocale, senza cantiere. */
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
