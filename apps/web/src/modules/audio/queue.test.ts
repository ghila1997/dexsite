import { describe, expect, it, vi } from "vitest";
import { createFlusher, type NoteStore, type PendingNote } from "./queue";

function note(id: string, createdAt: number): PendingNote {
  return {
    id,
    ownerId: "owner",
    inspectionId: "insp",
    blob: new Blob(["x"]),
    mime: "audio/webm",
    durationMs: 1000,
    createdAt,
    attempts: 0,
  };
}

function memoryStore(initial: PendingNote[] = []): NoteStore & { items: Map<string, PendingNote> } {
  const items = new Map(initial.map((n) => [n.id, n]));
  return {
    items,
    put: async (n) => void items.set(n.id, n),
    getAll: async () => [...items.values()],
    remove: async (id) => void items.delete(id),
  };
}

describe("createFlusher", () => {
  it("invia in ordine di registrazione e svuota la coda", async () => {
    const store = memoryStore([note("c", 3), note("a", 1), note("b", 2)]);
    const sent: string[] = [];
    const flush = createFlusher(store, async (n) => void sent.push(n.id));
    const result = await flush();
    expect(sent).toEqual(["a", "b", "c"]);
    expect(result).toEqual({ sent: ["a", "b", "c"], failed: [] });
    expect(store.items.size).toBe(0);
  });

  it("se l'invio fallisce il vocale resta in coda con un tentativo in piu'", async () => {
    const store = memoryStore([note("a", 1)]);
    const flush = createFlusher(store, async () => {
      throw new Error("rete assente");
    });
    const result = await flush();
    expect(result).toEqual({ sent: [], failed: ["a"] });
    expect(store.items.get("a")?.attempts).toBe(1);
  });

  it("un vocale che fallisce non blocca gli altri", async () => {
    const store = memoryStore([note("a", 1), note("b", 2)]);
    const flush = createFlusher(store, async (n) => {
      if (n.id === "a") throw new Error("boom");
    });
    const result = await flush();
    expect(result).toEqual({ sent: ["b"], failed: ["a"] });
    expect([...store.items.keys()]).toEqual(["a"]);
  });

  it("due flush in contemporanea non inviano due volte lo stesso vocale", async () => {
    const store = memoryStore([note("a", 1), note("b", 2)]);
    const upload = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 5));
    });
    const flush = createFlusher(store, upload);
    await Promise.all([flush(), flush()]);
    expect(upload).toHaveBeenCalledTimes(2);
  });

  it("dopo un fallimento un nuovo flush riprova e riesce", async () => {
    const store = memoryStore([note("a", 1)]);
    let fail = true;
    const flush = createFlusher(store, async () => {
      if (fail) throw new Error("rete assente");
    });
    await flush();
    fail = false;
    const result = await flush();
    expect(result.sent).toEqual(["a"]);
    expect(store.items.size).toBe(0);
  });
});
