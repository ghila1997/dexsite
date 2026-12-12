import { describe, expect, it } from "vitest";
import type { DocItem } from "@/modules/documento/types";
import { NO_LABOR_TOTAL, type LaborTotal } from "@/modules/prezzi/labor";
import { buildClientQuote, internalTotals, lineNumbers } from "./build";
import { DEFAULT_SETTINGS, type QuoteSettings } from "./types";

/** Manodopera calcolata nel preventivo (decisione 2026-12-12). Listino: faretto 12 €, presa 8 €; tariffa 30 €/ora. */

let seq = 0;
function item(p: Partial<DocItem>): DocItem {
  seq++;
  return {
    id: `id-${seq}`,
    zone: "items",
    title: `Voce ${seq}`,
    kind: "material",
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
    ...p,
  };
}

const settings = (p: Partial<QuoteSettings> = {}): QuoteSettings => ({ ...DEFAULT_SETTINGS, hourlyRate: 30, dailyRate: 200, ...p });
const total = (p: Partial<LaborTotal>): LaborTotal => ({ ...NO_LABOR_TOTAL, ...p });

const faretti = (p: Partial<DocItem> = {}) =>
  item({ title: "Sostituzione faretti", room: "Cucina", quantity: 2, unit: "pz", materialCost: 12, ...p });
const prese = (p: Partial<DocItem> = {}) =>
  item({ title: "Sostituzione prese", room: "Sala da pranzo", quantity: 3, unit: "pz", materialCost: 8, laborQty: 1.5, laborUnit: "ore", ...p });

const lines = (q: ReturnType<typeof buildClientQuote>) => q.groups.flatMap((g) => g.lines);

describe("l'esempio: 2 faretti in cucina, 3 prese in sala con un'ora e mezza", () => {
  it("materiale sulle voci, una sola riga Manodopera con le ore delle voci", () => {
    const q = buildClientQuote([faretti(), prese()], settings());
    expect(lines(q).map((l) => [l.title, l.amount])).toEqual([
      ["Sostituzione faretti", 24],
      ["Sostituzione prese", 24],
      ["Manodopera", 45],
    ]);
    const labor = lines(q).find((l) => l.labor)!;
    expect(labor).toMatchObject({ quantity: 1.5, unit: "ore", unitPrice: 30 });
    expect(q.subtotal).toBe(93);
  });

  it("avvisa che i faretti non hanno tempo (la manodopera generale e' automatica)", () => {
    const q = buildClientQuote([faretti(), prese()], settings());
    expect(q.warnings.laborMissing).toEqual([{ id: expect.any(String), title: "Sostituzione faretti" }]);
    expect(q.warnings.noLabor).toBe(false);
  });

  it("due vocali con due tempi: una riga Manodopera sola, sommata", () => {
    const q = buildClientQuote([faretti({ laborQty: 1, laborUnit: "ore" }), prese()], settings());
    const labor = lines(q).filter((l) => l.labor);
    expect(labor).toHaveLength(1);
    expect(labor[0]).toMatchObject({ quantity: 2.5, amount: 75 });
    expect(q.warnings.laborMissing).toEqual([]);
  });

  it("nessun tempo da nessuna parte: 'il preventivo non ha manodopera', nessuna riga Manodopera", () => {
    const q = buildClientQuote([faretti(), prese({ laborQty: null, laborUnit: null })], settings());
    expect(lines(q).some((l) => l.labor)).toBe(false);
    expect(q.warnings.noLabor).toBe(true);
    expect(q.warnings.laborMissing).toEqual([]);
  });

  it("0 vuol dire nessuna manodopera (sola fornitura): niente avviso per quella voce", () => {
    const q = buildClientQuote([faretti({ laborQty: 0 }), prese()], settings());
    expect(q.warnings.laborMissing).toEqual([]);
    expect(lines(q).find((l) => l.labor)!.quantity).toBe(1.5);
  });
});

describe("Fornitura e posa (tempo dentro il prezzo della voce)", () => {
  it("la voce vale materiale + suo tempo, con la dicitura, e il suo tempo non entra nella Manodopera", () => {
    const q = buildClientQuote([faretti({ laborQty: 0.5, laborUnit: "ore", laborIncluded: true }), prese()], settings());
    const f = lines(q).find((l) => l.title === "Sostituzione faretti")!;
    expect(f).toMatchObject({ amount: 39, unitPrice: null, laborNote: "Fornitura e posa in opera" });
    expect(lines(q).find((l) => l.labor)!.quantity).toBe(1.5);
    expect(q.subtotal).toBe(39 + 24 + 45);
  });

  it("tutte le voci compreso: nessuna riga Manodopera e nessun avviso", () => {
    const q = buildClientQuote(
      [faretti({ laborQty: 0.5, laborUnit: "ore", laborIncluded: true }), prese({ laborIncluded: true })],
      settings(),
    );
    expect(lines(q).some((l) => l.labor)).toBe(false);
    expect(q.warnings.noLabor).toBe(false);
    expect(q.warnings.laborMissing).toEqual([]);
    expect(q.subtotal).toBe(39 + 69);
  });

  it("acceso ma senza tempo: avvisa che la posa non e' nel prezzo", () => {
    const q = buildClientQuote([faretti({ laborIncluded: true }), prese()], settings());
    expect(q.warnings.includedNoTime).toEqual([{ id: expect.any(String), title: "Sostituzione faretti" }]);
    expect(lines(q).find((l) => l.title === "Sostituzione faretti")!.laborNote).toBeUndefined();
  });

  it("lavoro senza materiale (sistemare una tapparella, 2 ore) con l'interruttore: vale il solo tempo", () => {
    const q = buildClientQuote([item({ title: "Sistemazione tapparella", kind: "work", laborQty: 2, laborUnit: "ore", laborIncluded: true })], settings());
    expect(lines(q)[0]).toMatchObject({ amount: 60, laborNote: "Manodopera inclusa" });
    expect(q.warnings.unpriced).toEqual([]);
  });
});

describe("Manodopera generale scritta a mano", () => {
  it("il totale in ore vince sulla somma delle voci (la comprende, non si somma)", () => {
    const q = buildClientQuote([faretti(), prese()], settings(), total({ qty: 6, unit: "ore", seenHours: 1.5 }));
    const labor = lines(q).filter((l) => l.labor);
    expect(labor).toHaveLength(1);
    expect(labor[0]).toMatchObject({ quantity: 6, amount: 180 });
    expect(q.warnings.laborMissing).toEqual([]);
    expect(q.warnings.laborAdded).toBeNull();
  });

  it("scritto in euro: riga a corpo, e le ore per il margine si ricavano dalla tariffa", () => {
    const rows = [faretti(), prese()];
    const q = buildClientQuote(rows, settings(), total({ price: 300, seenHours: 1.5 }));
    expect(lines(q).find((l) => l.labor)).toMatchObject({ quantity: null, unit: null, unitPrice: 300, amount: 300 });
    expect(q.laborCostHours).toBe(10);
    const t = internalTotals(rows, q, 15);
    expect(t.labor).toBe(150);
    expect(t.laborWithoutCost).toBe(false);
  });

  it("scritto in euro senza tariffa a ora: le ore non si sanno, margine da completare", () => {
    const rows = [faretti(), prese()];
    const q = buildClientQuote(rows, settings({ hourlyRate: null }), total({ price: 300, seenHours: 1.5 }));
    expect(q.laborCostHours).toBeNull();
    expect(internalTotals(rows, q, 15).laborWithoutCost).toBe(true);
  });

  it("un vocale aggiunge 2 ore dopo il totale: l'app lo dice, non le aggiunge da sola", () => {
    const q = buildClientQuote(
      [faretti({ laborQty: 2, laborUnit: "ore" }), prese()],
      settings(),
      total({ qty: 6, unit: "ore", seenHours: 1.5 }),
    );
    expect(q.warnings.laborAdded).toBe(2);
    expect(lines(q).find((l) => l.labor)!.quantity).toBe(6);
  });
});

describe("ore e giornate, viste del preventivo", () => {
  it("ore e giornate: una giornata conta 8 ore, una sola riga alla tariffa a ora", () => {
    const q = buildClientQuote([faretti({ laborQty: 1, laborUnit: "giornate" }), prese()], settings());
    expect(lines(q).filter((l) => l.labor).map((l) => [l.quantity, l.unit, l.amount])).toEqual([[9.5, "ore", 285]]);
  });

  it("la tariffa a giornata non conta per la manodopera calcolata", () => {
    const q = buildClientQuote([faretti({ laborQty: 2, laborUnit: "giornate" })], settings({ dailyRate: null }));
    expect(lines(q).find((l) => l.labor)!.amount).toBe(480);
  });

  it("totale scritto in giornate: diventa ore", () => {
    const q = buildClientQuote([faretti(), prese()], settings(), total({ qty: 2, unit: "giornate", seenHours: 1.5 }));
    expect(lines(q).find((l) => l.labor)!.quantity).toBe(16);
    expect(q.total).toBeGreaterThan(0);
  });

  it("per ambiente: ogni stanza ha la sua manodopera", () => {
    const q = buildClientQuote([faretti({ laborQty: 1, laborUnit: "ore" }), prese()], settings({ groupMode: "room" }));
    const byRoom = Object.fromEntries(q.groups.map((g) => [g.label, g.lines.filter((l) => l.labor).map((l) => l.quantity)]));
    expect(byRoom).toEqual({ Cucina: [1], "Sala da pranzo": [1.5] });
  });

  it("per ambiente con il totale scritto: un gruppo Manodopera a parte", () => {
    const q = buildClientQuote([faretti(), prese()], settings({ groupMode: "room" }), total({ qty: 4, unit: "ore", seenHours: 1.5 }));
    expect(q.groups.at(-1)).toMatchObject({ label: "Manodopera", total: 120 });
  });

  it("per tipo: la Manodopera sta nei Lavori", () => {
    const q = buildClientQuote([faretti(), prese()], settings({ groupMode: "kind" }));
    expect(q.groups.map((g) => [g.label, g.lines.map((l) => l.title)])).toEqual([
      ["Lavori", ["Manodopera"]],
      ["Materiali", ["Sostituzione faretti", "Sostituzione prese"]],
    ]);
  });

  it("stesso totale in ogni vista", () => {
    const rows = [faretti({ laborQty: 1, laborUnit: "ore" }), prese(), faretti({ title: "Faretto bagno", room: "Bagno", laborQty: 0.5, laborUnit: "ore", laborIncluded: true })];
    const totals = (["none", "room", "kind"] as const).map((groupMode) => buildClientQuote(rows, settings({ groupMode })).total);
    expect(new Set(totals).size).toBe(1);
  });

  it("solo il totale: la Manodopera c'e' ma senza prezzo sulla riga", () => {
    const q = buildClientQuote([faretti(), prese()], settings({ groupSettings: { "*": { totalOnly: true } } }));
    expect(lines(q).find((l) => l.labor)!.showPrice).toBe(false);
    expect(q.total).toBeGreaterThan(0);
  });

  it("la riga Manodopera ha il suo numero nel PDF, dopo le voci", () => {
    const q = buildClientQuote([faretti(), prese()], settings());
    expect(Object.values(lineNumbers(q))).toEqual([1, 2, 3]);
  });

  it("manca la tariffa a ora: la Manodopera resta senza importo e c'e' l'avviso", () => {
    const q = buildClientQuote([prese()], settings({ hourlyRate: null }));
    expect(lines(q).find((l) => l.labor)!.amount).toBeNull();
    expect(q.warnings.missingRate).toEqual([{ id: "manodopera", title: "Manodopera", kind: "hour" }]);
  });
});

describe("voci di prima e manodopera a misura", () => {
  it("una riga 'Manodopera 2 ore' di prima si paga da sola e conta come tempo presente", () => {
    const q = buildClientQuote([faretti(), item({ title: "Manodopera", kind: "labor", quantity: 2, unit: "ore" })], settings());
    expect(lines(q).map((l) => [l.title, l.amount, !!l.labor])).toEqual([
      ["Sostituzione faretti", 24, false],
      ["Manodopera", 60, false],
    ]);
    expect(q.warnings.noLabor).toBe(false);
  });

  it("tinteggio a 9 €/m² con una giornata: il prezzo comprende il lavoro, il tempo va solo nel margine", () => {
    const rows = [item({ title: "Tinteggio pareti", kind: "work", quantity: 40, unit: "mq", unitPrice: 9, laborQty: 1, laborUnit: "giornate" })];
    const q = buildClientQuote(rows, settings());
    expect(lines(q).map((l) => [l.title, l.amount])).toEqual([["Tinteggio pareti", 360]]);
    expect(q.warnings.laborMissing).toEqual([]);
    expect(q.warnings.noLabor).toBe(false);
    expect(internalTotals(rows, q, 20).labor).toBe(160);
  });

  it("senza tempo sulle voci, una spesa e una manodopera a misura col prezzo non chiedono tempo", () => {
    const q = buildClientQuote(
      [item({ title: "Smaltimento", kind: "expense", unitPrice: 80 }), item({ title: "Tinteggio", kind: "work", quantity: 10, unit: "mq", unitPrice: 9 })],
      settings(),
    );
    expect(q.warnings.laborMissing).toEqual([]);
    expect(q.warnings.noLabor).toBe(false);
  });

  it("le voci escluse o interne non portano il loro tempo nella Manodopera", () => {
    const q = buildClientQuote([prese(), prese({ title: "Prese esterne", excluded: true }), prese({ title: "Prese garage", visibility: "internal" })], settings());
    expect(lines(q).find((l) => l.labor)!.quantity).toBe(1.5);
  });
});

describe("Tariffa della posa inclusa nella riga", () => {
  it("la riga usa la sua tariffa e la Manodopera resta alla tariffa delle impostazioni", () => {
    const q = buildClientQuote([faretti({ laborQty: 0.5, laborUnit: "ore", laborIncluded: true, laborRate: 50 }), prese()], settings());
    expect(lines(q).find((l) => l.title === "Sostituzione faretti")!.amount).toBe(24 + 25);
    expect(q.warnings.missingRate).toEqual([]);
  });
  it("senza tariffa nelle impostazioni la riga con la sua tariffa non manca di nulla", () => {
    const q = buildClientQuote([faretti({ laborQty: 0.5, laborUnit: "ore", laborIncluded: true, laborRate: 40 })], settings({ hourlyRate: null }));
    expect(lines(q).find((l) => l.title === "Sostituzione faretti")!.amount).toBe(44);
    expect(q.warnings.missingRate).toEqual([]);
  });
});
