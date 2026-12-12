import { describe, expect, it, vi } from "vitest";
import { processVoiceNote, type ClaimedNote, type ProcessDeps } from "./process";
import type { DocItem } from "./types";

const note: ClaimedNote = {
  id: "n1",
  inspectionId: "i1",
  storagePath: "u/i1/n1.webm",
  transcript: null,
};

const aiAdd = {
  add: [
    {
      ref: "a",
      zone: "items",
      title: "Imbiancatura",
      said: null,
      kind: "work",
      detail: null,
      room: "Salotto",
      quantity: 30,
      unit: "mq",
      visibility: "pdf",
      blocks_price: false,
      linked_to: null,
      catalog_item_id: null,
      catalog_guess_id: null,
      spoken_price: null,
    },
  ],
  update: [],
};

function makeDeps(over: Partial<ProcessDeps> = {}): ProcessDeps & { statuses: string[] } {
  const statuses: string[] = [];
  const deps: ProcessDeps = {
    claim: vi.fn(async () => note),
    setStatus: vi.fn(async (_id, status) => void statuses.push(status)),
    saveTranscript: vi.fn(async () => {}),
    signedUrl: vi.fn(async () => "https://signed"),
    transcribe: vi.fn(async () => "Pareti del salotto trenta metri quadri"),
    loadItems: vi.fn(async () => [] as DocItem[]),
    loadRemoved: vi.fn(async () => [] as string[]),
    loadCatalog: vi.fn(async () => []),
    extract: vi.fn(async () => aiAdd),
    apply: vi.fn(async () => {}),
    needsClientHint: vi.fn(async () => false),
    extractClient: vi.fn(async () => ({ name: null, address: null })),
    saveClientHint: vi.fn(async () => {}),
    assignFromHint: vi.fn(async () => {}),
    ...over,
  };
  return Object.assign(deps, { statuses });
}

describe("processVoiceNote", () => {
  it("percorso felice: trascrive, estrae, applica, finisce 'done'", async () => {
    const deps = makeDeps();
    const result = await processVoiceNote("n1", deps);
    expect(result).toBe("done");
    expect(deps.saveTranscript).toHaveBeenCalledWith("n1", "Pareti del salotto trenta metri quadri");
    expect(deps.apply).toHaveBeenCalledTimes(1);
    expect(deps.statuses).toEqual(["extracting", "done"]);
  });

  it("se il vocale e' gia' in lavorazione non fa nulla", async () => {
    const deps = makeDeps({ claim: vi.fn(async () => null) });
    expect(await processVoiceNote("n1", deps)).toBe("skipped");
    expect(deps.transcribe).not.toHaveBeenCalled();
    expect(deps.apply).not.toHaveBeenCalled();
  });

  it("errore di trascrizione: stato 'error' col messaggio, niente estrazione", async () => {
    const deps = makeDeps({
      transcribe: vi.fn(async () => {
        throw new Error("Deepgram non risponde");
      }),
    });
    expect(await processVoiceNote("n1", deps)).toBe("error");
    expect(deps.setStatus).toHaveBeenLastCalledWith("n1", "error", "Deepgram non risponde");
    expect(deps.extract).not.toHaveBeenCalled();
  });

  it("trascrizione vuota (silenzio): finisce 'done' senza chiamare l'AI", async () => {
    const deps = makeDeps({ transcribe: vi.fn(async () => "   ") });
    expect(await processVoiceNote("n1", deps)).toBe("done");
    expect(deps.extract).not.toHaveBeenCalled();
  });

  it("nuovo tentativo dopo un errore di estrazione: riusa la trascrizione", async () => {
    const deps = makeDeps({ claim: vi.fn(async () => ({ ...note, transcript: "gia' trascritto" })) });
    await processVoiceNote("n1", deps);
    expect(deps.transcribe).not.toHaveBeenCalled();
    expect(deps.extract).toHaveBeenCalledWith("gia' trascritto", expect.anything(), expect.anything(), null);
  });

  it("output dell'AI non valido: stato 'error', niente modifiche al documento", async () => {
    const deps = makeDeps({ extract: vi.fn(async () => ({ add: [{ zone: "prezzi" }], update: [] })) });
    expect(await processVoiceNote("n1", deps)).toBe("error");
    expect(deps.apply).not.toHaveBeenCalled();
  });

  it("ricarica il documento dopo l'AI: una riga toccata nel frattempo non viene sovrascritta", async () => {
    const before: DocItem = {
      id: "e1", zone: "items", title: "Pareti", includedMaterial: null, materialIncluded: false, detail: null, room: null, quantity: 30, unit: "mq",
      visibility: "pdf", excluded: false, touched: false, done: false, blocksPrice: false, linkedItemId: null, sortOrder: 1000,
      spokenTitle: null, kind: "work", catalogItemId: null, catalogGuessId: null, unitPrice: null, materialCost: null, spokenPrice: null,
    };
    const loadItems = vi
      .fn<() => Promise<DocItem[]>>()
      .mockResolvedValueOnce([before])
      .mockResolvedValueOnce([{ ...before, touched: true }]);
    const deps = makeDeps({
      loadItems,
      extract: vi.fn(async () => ({
        add: [],
        update: [{ id: "e1", title: null, detail: null, room: null, quantity: 99, unit: null, spoken_price: null }],
      })),
    });
    await processVoiceNote("n1", deps);
    expect(loadItems).toHaveBeenCalledTimes(2);
    const plan = (deps.apply as ReturnType<typeof vi.fn>).mock.calls[0][1];
    expect(plan.updates).toEqual([]);
    expect(plan.skippedTouched).toBe(1);
  });
});

describe("processVoiceNote: cliente nominato", () => {
  it("sopralluogo da assegnare: chiede il cliente a parte e lo salva", async () => {
    const deps = makeDeps({
      needsClientHint: vi.fn(async () => true),
      extractClient: vi.fn(async () => ({ name: " Anna ", address: "via Olona 13" })),
    });
    await processVoiceNote("n1", deps);
    expect(deps.saveClientHint).toHaveBeenCalledWith(note.inspectionId, { name: "Anna", address: "via Olona 13" });
    expect(deps.assignFromHint).toHaveBeenCalledWith(note.inspectionId, { name: "Anna", address: "via Olona 13" });
  });
  it("sopralluogo gia' assegnato: nessuna chiamata in piu'", async () => {
    const deps = makeDeps();
    await processVoiceNote("n1", deps);
    expect(deps.extractClient).not.toHaveBeenCalled();
    expect(deps.saveClientHint).not.toHaveBeenCalled();
  });
  it("niente cliente detto: niente da salvare", async () => {
    const deps = makeDeps({ needsClientHint: vi.fn(async () => true) });
    await processVoiceNote("n1", deps);
    expect(deps.saveClientHint).not.toHaveBeenCalled();
    expect(deps.assignFromHint).not.toHaveBeenCalled();
  });
  it("se il suggerimento fallisce il vocale e' comunque fatto", async () => {
    const deps = makeDeps({
      needsClientHint: vi.fn(async () => true),
      extractClient: vi.fn(async () => {
        throw new Error("boom");
      }),
    });
    expect(await processVoiceNote("n1", deps)).toBe("done");
  });
});
