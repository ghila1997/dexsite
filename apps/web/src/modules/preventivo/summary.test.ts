import { describe, expect, it } from "vitest";
import { buildClientQuote } from "./build";
import type { DocItem } from "@/modules/documento/types";
import { collapsedSummary, countWarnings, conditionsSummary, includedSummary, lookSummary, pricesSummary, vatSummary } from "./summary";
import { DEFAULT_SETTINGS, type QuoteSettings } from "./types";

const s = (p: Partial<QuoteSettings> = {}): QuoteSettings => ({ ...DEFAULT_SETTINGS, ...p });

describe("riassunti di Prezzi e condizioni", () => {
  it("prezzi: ricarico, tariffe impostate, arrotondamento", () => {
    expect(pricesSummary(s({ markup: 20, hourlyRate: 40, dailyRate: 250, rounding: "euro" }))).toBe("Ricarico 20% · 40 €/ora · 250 €/giorno · arrotondo all'euro");
    expect(pricesSummary(s({ markup: 12.5 }))).toBe("Ricarico 12,5% · arrotondo al centesimo");
    expect(pricesSummary(s())).toBe("Materiali al costo · arrotondo al centesimo");
  });

  it("IVA e sconto", () => {
    expect(vatSummary(s({ vatRate: 10 }))).toBe("IVA 10% · nessuno sconto");
    expect(vatSummary(s({ discount: 50 }))).toMatch(/^IVA 22% · sconto 50,00\s€$/);
  });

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

  it("riga chiusa: tariffe e IVA", () => {
    expect(collapsedSummary(s({ markup: 20, hourlyRate: 40, dailyRate: 250 }))).toBe("Ricarico 20% · 40 €/ora · 250 €/giorno · IVA 22%");
    expect(collapsedSummary(s())).toBe("IVA 22%");
  });
});

let seq = 0;
function item(p: Partial<DocItem>): DocItem {
  seq++;
  return { id: `id-${seq}`, zone: "items", title: `Voce ${seq}`, detail: null, room: null, quantity: null, unit: null, visibility: "pdf", excluded: false, touched: false, done: false, blocksPrice: false, linkedItemId: null, sortOrder: seq, catalogItemId: null, catalogGuessId: null, unitPrice: null, materialCost: null, spokenPrice: null, ...p };
}

describe("countWarnings", () => {
  it("conta ogni cosa da controllare", () => {
    const q = buildClientQuote([item({ title: "Senza prezzo" }), item({ title: "Interna", unitPrice: 5, visibility: "internal" })], DEFAULT_SETTINGS);
    expect(countWarnings(q.warnings)).toBe(2);
    expect(countWarnings(buildClientQuote([], DEFAULT_SETTINGS).warnings)).toBe(1);
  });
});
