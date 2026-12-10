import { describe, expect, it } from "vitest";
import type { DocItem } from "@/modules/documento/types";
import { buildClientQuote } from "@/modules/preventivo/build";
import { DEFAULT_SETTINGS } from "@/modules/preventivo/types";
import { buildPdfData, changedSince, formatQuoteNumber, missingBusinessData, parseSnapshot, pdfFileName, pdfText, romeDay } from "./data";

let seq = 0;
function item(p: Partial<DocItem>): DocItem {
  seq++;
  return {
    id: `id-${seq}`,
    zone: "items",
    title: `Voce ${seq}`,
    detail: null,
    includedMaterial: null,
    materialIncluded: false,
    room: null,
    quantity: null,
    unit: null,
    visibility: "pdf",
    excluded: false,
    touched: false,
    done: false,
    blocksPrice: false,
    linkedItemId: null,
    sortOrder: seq,
    catalogItemId: null,
    catalogGuessId: null,
    unitPrice: null,
    materialCost: null,
    spokenPrice: null,
    spokenTitle: null,
    kind: "work",
    ...p,
  };
}

const NOW = new Date("2026-12-07T10:00:00Z");

function data(items: DocItem[], settings = DEFAULT_SETTINGS) {
  return buildPdfData({
    quote: buildClientQuote(items, settings),
    settings,
    business: { business_name: "Rossi Imbiancature", vat_number: "IT123", phone: null, contact_email: null, address: null },
    client: { name: "Bianchi", address: "Via Verdi 3, Bergamo", taxCode: "BNCMRA70A01A794X", vatNumber: null },
    workAddress: "Via Roma 1",
    number: "2026-001",
    now: NOW,
  });
}

describe("buildPdfData: nel PDF solo quello che vede il cliente", () => {
  it("niente acquisto, ricarico, costi, margine, voci interne ne' avvisi", () => {
    const d = data(
      [
        item({ title: "Presa", quantity: 2, unit: "pz", unitPrice: 55, materialCost: 8.37 }),
        item({ title: "Voce segreta", unitPrice: 999, visibility: "internal" }),
        item({ title: "Nota segreta", zone: "context", visibility: "internal" }),
        item({ title: "Attivita segreta", zone: "tasks", blocksPrice: true }),
      ],
      { ...DEFAULT_SETTINGS, markup: 37 },
    );
    const json = JSON.stringify(d);
    expect(json).not.toContain("segret");
    expect(json).not.toContain("8.37");
    expect(json).not.toContain("materialCost");
    expect(json).not.toContain("markup");
    expect(json).not.toContain("warnings");
    expect(json).not.toContain("999");
    expect(d.quote.total).toBe(134.2); // 110 + IVA 22%
  });

  it("e' JSON puro: si salva e si rilegge uguale", () => {
    const d = data([item({ title: "Presa", unitPrice: 50 })]);
    expect(parseSnapshot(JSON.parse(JSON.stringify(d)))).toEqual(d);
  });

  it("dati dell'impresa e del cliente, data di Roma", () => {
    const d = data([]);
    expect(d.business.name).toBe("Rossi Imbiancature");
    expect(d.client).toEqual({ name: "Bianchi", address: "Via Verdi 3, Bergamo", taxCode: "BNCMRA70A01A794X", vatNumber: null, phone: null, email: null });
    expect(d.workAddress).toBe("Via Roma 1");
    expect(d.date).toBe("2026-12-07");
  });

  it("oggetto: il titolo del lavoro ripulito; vuoto o mancante = nessun oggetto", () => {
    const base = { quote: buildClientQuote([], DEFAULT_SETTINGS), settings: DEFAULT_SETTINGS, business: null, client: { name: null, address: null }, workAddress: null, number: null, now: NOW };
    expect(buildPdfData({ ...base, subject: "  Rifacimento bagno " }).subject).toBe("Rifacimento bagno");
    expect(buildPdfData({ ...base, subject: "   " }).subject).toBeNull();
    expect(buildPdfData(base).subject).toBeNull();
  });
});

describe("changedSince", () => {
  it("senza invio: niente da segnalare", () => {
    expect(changedSince(data([]), null)).toBe(false);
  });
  it("cambia un prezzo: modificato", () => {
    const sent = data([item({ id: "a", title: "Presa", unitPrice: 50 })]);
    const now = data([item({ id: "a", title: "Presa", unitPrice: 60 })]);
    expect(changedSince(now, sent)).toBe(true);
  });
  it("cambiano solo data, numero, oggetto o dati dell'impresa: non modificato", () => {
    const sent = data([item({ id: "a", title: "Presa", unitPrice: 50 })]);
    const now = { ...sent, date: "2027-01-02", number: "2027-004", subject: "Rifacimento bagno", business: { ...sent.business, phone: "333" } };
    expect(changedSince(now, sent)).toBe(false);
  });
  it("cambia il luogo dei lavori: modificato; cambiano solo indirizzo o dati fiscali del cliente: no", () => {
    const sent = data([item({ id: "a", title: "Presa", unitPrice: 50 })]);
    expect(changedSince({ ...sent, workAddress: "Via Milano 2" }, sent)).toBe(true);
    expect(changedSince({ ...sent, client: { ...sent.client, address: "Altrove", vatNumber: "IT1" } }, sent)).toBe(false);
  });
  it("fotografia di prima del luogo dei lavori: l'indirizzo del cantiere conta come luogo dei lavori", () => {
    const now = data([item({ id: "a", title: "Presa", unitPrice: 50 })]);
    const { workAddress, ...old } = now;
    const oldSnap = JSON.parse(JSON.stringify({ ...old, client: { name: "Bianchi", address: workAddress } }));
    expect(changedSince(now, parseSnapshot(oldSnap))).toBe(false);
    expect(changedSince({ ...now, workAddress: "Via Milano 2" }, parseSnapshot(oldSnap))).toBe(true);
  });
});

describe("parseSnapshot", () => {
  it("rifiuta valori rotti", () => {
    expect(parseSnapshot(null)).toBeNull();
    expect(parseSnapshot({})).toBeNull();
    expect(parseSnapshot({ v: 2, date: "x", quote: {}, business: {}, client: {} })).toBeNull();
  });
  it("fotografia vecchia: l'indirizzo del cliente diventa il luogo dei lavori", () => {
    const old = { v: 1, date: "2026-12-01", quote: {}, business: {}, client: { name: "Anna", address: "Via Olona 13" } };
    const d = parseSnapshot(old)!;
    expect(d.workAddress).toBe("Via Olona 13");
    expect(d.client.address).toBeNull();
  });
});

describe("numero e nome del file", () => {
  it("2026-001, null se manca", () => {
    expect(formatQuoteNumber(2026, 1)).toBe("2026-001");
    expect(formatQuoteNumber(2026, 1234)).toBe("2026-1234");
    expect(formatQuoteNumber(null, 3)).toBeNull();
    expect(formatQuoteNumber(2026, null)).toBeNull();
  });
  it("nome del file leggibile e sicuro", () => {
    expect(pdfFileName("2026-001", "Rossi")).toBe("Preventivo 2026-001 - Rossi.pdf");
    expect(pdfFileName("2026-001", "Niccolò D'Angelo / Srl")).toBe("Preventivo 2026-001 - Niccolo D'Angelo Srl.pdf");
    expect(pdfFileName(null, null)).toBe("Preventivo bozza.pdf");
    expect(pdfFileName("2026-002", "  ")).toBe("Preventivo 2026-002.pdf");
  });
  it("giorno di Roma anche a mezzanotte UTC", () => {
    expect(romeDay(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01");
  });
});

describe("pdfText: solo caratteri che il font del PDF sa scrivere", () => {
  it("accenti, euro, per e punto in mezzo restano", () => {
    expect(pdfText("Città: 1.250,50 € · 2 × 3 «ok» – già")).toBe("Città: 1.250,50 € · 2 × 3 «ok» – già");
  });
  it("il meno tipografico diventa un trattino, emoji e simboli strani spariscono", () => {
    expect(pdfText("− 10 €")).toBe("- 10 €");
    expect(pdfText("Fatto 👍 ✓")).toBe("Fatto  ");
  });
  it("gli a capo restano, le tabulazioni diventano spazi", () => {
    expect(pdfText("a\nb\tc")).toBe("a\nb c");
  });
});

describe("changedSince e materiale compreso", () => {
  it("una copia inviata prima del materiale compreso non risulta modificata", () => {
    const sent = data([item({ id: "a", title: "Presa", unitPrice: 50 })]);
    // Le copie vecchie non hanno la chiave: devono restare uguali alle righe di oggi senza materiale.
    const old = JSON.parse(JSON.stringify(sent));
    expect(changedSince(data([item({ id: "a", title: "Presa", unitPrice: 50 })]), old)).toBe(false);
  });
  it("aggiungere il materiale compreso dopo l'invio: modificato", () => {
    const sent = data([item({ id: "a", title: "Tinteggio", unitPrice: 50 })]);
    const now = data([item({ id: "a", title: "Tinteggio", unitPrice: 50, materialIncluded: true, includedMaterial: "lavabile" })]);
    expect(changedSince(now, sent)).toBe(true);
  });
});

describe("changedSince e copia salvata nel database", () => {
  // Il database (jsonb) riordina le chiavi: la copia riletta ha gli stessi valori in un altro ordine.
  function reorder(v: unknown): unknown {
    if (Array.isArray(v)) return v.map(reorder);
    if (v && typeof v === "object") {
      const keys = Object.keys(v as Record<string, unknown>).sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
      return Object.fromEntries(keys.map((k) => [k, reorder((v as Record<string, unknown>)[k])]));
    }
    return v;
  }
  it("stesso contenuto con le chiavi in un altro ordine: non modificato", () => {
    const sent = data([item({ id: "a", title: "Pittura lavabile", unit: "litri", quantity: 1, unitPrice: 10 })]);
    const stored = reorder(JSON.parse(JSON.stringify(sent))) as typeof sent;
    expect(JSON.stringify(stored)).not.toBe(JSON.stringify(sent));
    expect(changedSince(data([item({ id: "a", title: "Pittura lavabile", unit: "litri", quantity: 1, unitPrice: 10 })]), stored)).toBe(false);
  });
});

describe("missingBusinessData", () => {
  it("elenca i dati essenziali che mancano, l'email non serve", () => {
    expect(missingBusinessData({ business_name: "SitePilot", address: " ", vat_number: null })).toEqual(["l'indirizzo", "la partita IVA", "il telefono"]);
    expect(missingBusinessData({ business_name: "Rossi", address: "Via Roma 1", vat_number: "IT01234567890", phone: "333 1234567" })).toEqual([]);
    expect(missingBusinessData(null)).toHaveLength(4);
  });
});
