import { describe, expect, it } from "vitest";
import type { PersistedClient } from "@tanstack/react-query-persist-client";
import { userPersister, type CacheBackend, type StoredCache } from "./persister";

function memoryBackend(initial?: StoredCache) {
  let value: unknown = initial;
  const backend: CacheBackend = {
    get: async () => value,
    set: async (v) => void (value = v),
    del: async () => void (value = undefined),
  };
  return { backend, peek: () => value };
}

const client = (tag: string) => ({ timestamp: 1, buster: tag, clientState: { queries: [], mutations: [] } }) as PersistedClient;

describe("userPersister", () => {
  it("restituisce la memoria a chi l'ha scritta", async () => {
    const { backend } = memoryBackend({ userId: "a", client: client("x") });
    const p = userPersister(backend, async () => "a");
    expect(await p.restoreClient()).toEqual(client("x"));
  });

  it("un altro account sullo stesso telefono non vede i dati e la memoria si cancella", async () => {
    const m = memoryBackend({ userId: "a", client: client("x") });
    const p = userPersister(m.backend, async () => "b");
    expect(await p.restoreClient()).toBeUndefined();
    expect(m.peek()).toBeUndefined();
  });

  it("senza nessuno dentro non restituisce e non salva niente", async () => {
    const m = memoryBackend({ userId: "a", client: client("x") });
    const p = userPersister(m.backend, async () => null);
    expect(await p.restoreClient()).toBeUndefined();
    await p.persistClient(client("y"));
    expect(m.peek()).toBeUndefined();
  });

  it("salva con l'account di chi e' dentro", async () => {
    const m = memoryBackend();
    const p = userPersister(m.backend, async () => "a");
    await p.restoreClient();
    await p.persistClient(client("y"));
    expect(m.peek()).toEqual({ userId: "a", client: client("y") });
  });

  it("dopo l'uscita non salva piu' con il vecchio account", async () => {
    const m = memoryBackend();
    let who: string | null = "a";
    const p = userPersister(m.backend, async () => who);
    await p.restoreClient();
    await p.removeClient();
    who = null;
    await p.persistClient(client("y"));
    expect(m.peek()).toBeUndefined();
  });

  it("dati salvati rovinati non rompono l'apertura", async () => {
    const backend: CacheBackend = { get: async () => "rotto", set: async () => {}, del: async () => {} };
    const p = userPersister(backend, async () => "a");
    expect(await p.restoreClient()).toBeUndefined();
  });
});
