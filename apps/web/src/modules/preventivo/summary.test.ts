import { describe, expect, it } from "vitest";
import { buildClientQuote } from "./build";
import type { DocItem } from "@/modules/documento/types";
import { countWarnings, conditionsSummary, includedSummary, lookSummary, sendBlockers } from "./summary";
import { DEFAULT_SETTINGS, type QuoteSettings } from "./types";

const s = (p: Partial<QuoteSettings> = {}): QuoteSettings => ({ ...DEFAULT_SETTINGS, ...p });

describe("riassunti di Prezzi e condizioni", () => {


  it("come appare: la scelta, e le stanze con solo il totale", () => {
    const rooms = [
      { key: "cucina", label: "Cucina" },
      { key: "bagno", label: "Bagno" },
    ];
    expect(lookSummary(s(), rooms)).toBe("Voce per voce");
    expect(lookSummary(s({ groupSettings: { "*": { totalOnly: true } } }), rooms)).toBe("Solo il totale");
    expect(lookSummary(s({ groupMode: "room", groupSettings: { cucina: { totalOnly: true } } }), rooms)).toBe("Per stanza · Cucina solo il totale");
    expect(lookSummary(s({ groupMode: "room" }), rooms)).toBe("Per stanza, voce per voce");
    expect(lookSummary(s({ groupMode: "room", groupSettings: { cucina: { totalOnly: true }, bagno: { totalOnly: true } } }), rooms)).toBe(
      "Per stanza, solo i totali",
    );
  });

  it("come appare per tipo: i tipi con solo il totale", () => {
    const kinds = [
      { key: "tipo:work", label: "Lavori" },
      { key: "tipo:material", label: "Materiali" },
    ];
    expect(lookSummary(s({ groupMode: "kind" }), [], kinds)).toBe("Per tipo, voce per voce");
    expect(lookSummary(s({ groupMode: "kind", groupSettings: { "tipo:material": { totalOnly: true } } }), [], kinds)).toBe("Per tipo · Materiali solo il totale");
  });

  it("compreso e non compreso", () => {
    expect(includedSummary(s(), 0)).toBe("Niente da aggiungere");
    expect(includedSummary(s({ includedNotes: "Pulizia", excludedNotes: "Ponteggi" }), 2)).toBe("compreso scritto · 2 voci escluse · Ponteggi");
    expect(includedSummary(s(), 1)).toBe("1 voce esclusa");
  });

  it("condizioni: prima parte su una riga", () => {
    expect(conditionsSummary(s())).toBe("Nessuna condizione");
    expect(conditionsSummary(s({ conditions: "Validità 30 giorni.\nAcconto 30% all'inizio lavori, saldo a fine lavori." }))).toBe(
      "Validità 30 giorni. Acconto 30% all'inizio lavo…",
    );
  });

});

let seq = 0;
function item(p: Partial<DocItem>): DocItem {
  seq++;
  return { id: `id-${seq}`, zone: "items", title: `Voce ${seq}`, includedMaterial: null, materialIncluded: false, detail: null, room: null, quantity: null, unit: null, visibility: "pdf", excluded: false, touched: false, done: false, blocksPrice: false, linkedItemId: null, sortOrder: seq, catalogItemId: null, catalogGuessId: null, unitPrice: null, materialCost: null, spokenPrice: null, spokenTitle: null, kind: "work", ...p };
}

describe("countWarnings", () => {
  it("conta ogni cosa da controllare", () => {
    const q = buildClientQuote([item({ title: "Senza prezzo" }), item({ title: "Interna", unitPrice: 5, visibility: "internal" })], DEFAULT_SETTINGS);
    expect(countWarnings(q.warnings)).toBe(2);
    expect(countWarnings(buildClientQuote([], DEFAULT_SETTINGS).warnings)).toBe(1);
  });
});

describe("sendBlockers", () => {
  it("dice cosa manca su ogni riga che blocca l'invio", () => {
    const q = buildClientQuote(
      [
        item({ id: "m", title: "Stucco", kind: "material", quantity: 1, unitPrice: 12 }),
        item({ id: "t", title: "Tinteggio", kind: "work", materialIncluded: true, quantity: 1, unitPrice: 9 }),
        item({ id: "b", title: "Colla", kind: "material", quantity: 1, unitPrice: 3, materialCost: 5 }),
        item({ id: "p", title: "Presa", kind: "work", quantity: 1, unitPrice: 55 }),
      ],
      DEFAULT_SETTINGS,
    );
    expect(sendBlockers(q.warnings)).toEqual([
      { id: "m", title: "Stucco", text: "manca il prezzo d'acquisto" },
      { id: "t", title: "Tinteggio", text: "manca quanto spendi di materiale" },
      { id: "b", title: "Colla", text: "il prezzo è sotto il costo" },
    ]);
  });
});
