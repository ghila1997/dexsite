import { describe, expect, it } from "vitest";
import { rowFigures, summarize, type PricedRow } from "./calc";
import type { PricingContext } from "./pricing";

const ctx = (over: Partial<PricingContext> = {}): PricingContext => ({
  markup: null,
  rate: 35,
  laborUnit: "hour",
  rounding: "cent",
  ...over,
});

const base: PricedRow = {
  id: "r1",
  title: "Presa",
  zone: "items",
  excluded: false,
  quantity: 2,
  unit: "pz",
  unitPrice: 55,
  materialCost: 8,
  laborHours: 0.5,
};

const manodopera: PricedRow = {
  id: "m1",
  title: "Manodopera",
  zone: "items",
  excluded: false,
  quantity: 16,
  unit: "ore",
  unitPrice: null,
  materialCost: null,
  laborHours: null,
};

describe("rowFigures", () => {
  it("quantita' x prezzo, materiali e manodopera (ore per unita' delle voci vecchie)", () => {
    expect(rowFigures(base, ctx(), 30)).toMatchObject({ qty: 2, price: 55, source: "written", revenue: 110, materials: 16, labor: 30 });
  });
  it("senza quantita' vale 1 (voce a corpo)", () => {
    expect(rowFigures({ ...base, quantity: null }, ctx(), 30).revenue).toBe(55);
  });
  it("senza prezzo ne' costo: ricavo nullo; senza costo orario: manodopera nulla", () => {
    const f = rowFigures({ ...base, unitPrice: null, materialCost: null }, ctx(), null);
    expect(f.revenue).toBeNull();
    expect(f.labor).toBeNull();
  });
  it("prezzo calcolato da acquisto + ricarico, prezzo x quantita' = importo", () => {
    const f = rowFigures({ ...base, quantity: 3, unitPrice: null, materialCost: 6.47 }, ctx({ markup: 30, rounding: "ten_cents" }), null);
    expect(f.price).toBe(8.4);
    expect(f.revenue).toBe(25.2);
    expect(f.source).toBe("markup");
  });
  it("Manodopera: ore x tariffa, costo = ore x costo orario", () => {
    expect(rowFigures(manodopera, ctx(), 25)).toMatchObject({ qty: 16, price: 35, source: "rate", revenue: 560, labor: 400, isLabor: true });
  });
  it("Manodopera senza ore: fuori dal totale", () => {
    expect(rowFigures({ ...manodopera, quantity: null }, ctx(), 25)).toMatchObject({ qty: null, revenue: null, labor: null });
  });
  it("a giornate le ore per unita' delle voci vecchie non contano", () => {
    expect(rowFigures(base, ctx({ laborUnit: "day" }), 200).labor).toBeNull();
  });
  it("arrotonda ai centesimi", () => {
    expect(rowFigures({ ...base, quantity: 3, unitPrice: 0.1 }, ctx(), null).revenue).toBe(0.3);
  });
});

describe("summarize", () => {
  it("somma solo le voci di preventivo non escluse", () => {
    const s = summarize(
      [
        base,
        { ...base, id: "x", excluded: true },
        { ...base, id: "t", zone: "tasks" },
        { ...base, id: "u", unitPrice: null, materialCost: null, laborHours: null },
        manodopera,
      ],
      ctx(),
      30,
    );
    expect(s).toEqual({
      revenue: 670,
      materials: 16,
      labor: 510,
      cost: 526,
      margin: 144,
      marginPct: 144 / 670,
      unpriced: 1,
      missingQuantity: [],
      laborWithoutCost: false,
    });
  });
  it("Manodopera senza ore: segnalata e non conteggiata come 'senza prezzo'", () => {
    const s = summarize([{ ...manodopera, quantity: null }], ctx(), 30);
    expect(s.missingQuantity).toEqual([{ id: "m1", title: "Manodopera" }]);
    expect(s.unpriced).toBe(0);
    expect(s.revenue).toBe(0);
  });
  it("manodopera senza costo orario: niente avviso, ma il margine si nasconde", () => {
    const s = summarize([manodopera], ctx(), null);
    expect(s.laborWithoutCost).toBe(true);
    expect(s.revenue).toBe(560);
  });
  it("solo materiali senza costo orario: margine vero", () => {
    const s = summarize([{ ...base, laborHours: null }], ctx(), null);
    expect(s.laborWithoutCost).toBe(false);
  });
  it("nessuna voce: tutto a zero", () => {
    expect(summarize([], ctx(), 30)).toMatchObject({ revenue: 0, cost: 0, margin: 0, marginPct: null, unpriced: 0 });
  });
});
