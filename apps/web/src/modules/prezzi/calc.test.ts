import { describe, expect, it } from "vitest";
import { costsOf, rowFigures, type PricedRow } from "./calc";
import type { PricingContext } from "./pricing";

const ctx = (over: Partial<PricingContext> = {}): PricingContext => ({
  markup: null,
  hourlyRate: 35,
  dailyRate: 250,
  rounding: "cent",
  ...over,
});

const presa: PricedRow = { quantity: 2, unit: "pz", unitPrice: 55, materialCost: 8 };
const ore: PricedRow = { quantity: 16, unit: "ore", unitPrice: null, materialCost: null };

describe("rowFigures", () => {
  it("quantita' x prezzo", () => {
    expect(rowFigures(presa, ctx())).toMatchObject({ qty: 2, price: 55, source: "written", revenue: 110, laborKind: null });
  });
  it("senza quantita' vale 1 (voce a corpo)", () => {
    expect(rowFigures({ ...presa, quantity: null }, ctx()).revenue).toBe(55);
  });
  it("senza prezzo ne' acquisto: importo nullo", () => {
    expect(rowFigures({ ...presa, unitPrice: null, materialCost: null }, ctx()).revenue).toBeNull();
  });
  it("prezzo calcolato da acquisto + ricarico, prezzo x quantita' = importo", () => {
    const f = rowFigures({ ...presa, quantity: 3, unitPrice: null, materialCost: 6.47 }, ctx({ markup: 30, rounding: "ten_cents" }));
    expect(f).toMatchObject({ price: 8.4, revenue: 25.2, source: "markup" });
  });
  it("lavoro a ore: ore x tariffa a ora", () => {
    expect(rowFigures(ore, ctx())).toMatchObject({ qty: 16, price: 35, source: "rate", revenue: 560, laborKind: "hour" });
  });
  it("lavoro a giornate: tariffa a giornata", () => {
    expect(rowFigures({ ...ore, quantity: 3, unit: "giornate" }, ctx())).toMatchObject({ price: 250, revenue: 750, laborKind: "day" });
  });
  it("lavoro senza ore: fuori dal totale", () => {
    expect(rowFigures({ ...ore, quantity: null }, ctx())).toMatchObject({ qty: null, revenue: null });
  });
  it("arrotonda ai centesimi", () => {
    expect(rowFigures({ ...presa, quantity: 3, unitPrice: 0.1 }, ctx()).revenue).toBe(0.3);
  });
});

describe("costsOf", () => {
  it("materiali = quantita' x acquisto; manodopera = ore x costo orario", () => {
    expect(costsOf([presa, ore], 25)).toEqual({ materials: 16, labor: 400, cost: 416, laborWithoutCost: false });
  });
  it("una giornata costa 8 ore", () => {
    expect(costsOf([{ ...ore, quantity: 3, unit: "giornate" }], 25).labor).toBe(600);
  });
  it("lavoro senza ore: nessun costo", () => {
    expect(costsOf([{ ...ore, quantity: null }], 25)).toEqual({ materials: 0, labor: 0, cost: 0, laborWithoutCost: false });
  });
  it("lavoro a tempo senza costo orario: il margine si nasconde (laborWithoutCost), nessun avviso", () => {
    expect(costsOf([ore], null).laborWithoutCost).toBe(true);
  });
  it("solo materiali senza costo orario: margine vero", () => {
    expect(costsOf([presa], null)).toEqual({ materials: 16, labor: 0, cost: 16, laborWithoutCost: false });
  });
  it("a corpo senza quantita': il materiale conta una volta", () => {
    expect(costsOf([{ ...presa, quantity: null }], null).materials).toBe(8);
  });
});
