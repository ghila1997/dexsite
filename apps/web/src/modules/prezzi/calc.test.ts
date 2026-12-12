import { describe, expect, it } from "vitest";
import { costsOf, rowFigures, type PricedRow } from "./calc";
import type { PricingContext } from "./pricing";

const ctx = (over: Partial<PricingContext> = {}): PricingContext => ({
  markup: null,
  hourlyRate: 35,
  rounding: "cent",
  ...over,
});

const presa: PricedRow = { quantity: 2, unit: "pz", unitPrice: 55, materialCost: 8 };

describe("rowFigures", () => {
  it("quantita' x prezzo", () => {
    expect(rowFigures(presa, ctx())).toMatchObject({ qty: 2, price: 55, source: "written", revenue: 110, laborInRow: null });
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
  it("manodopera inclusa: prezzo della voce + tempo alla tariffa", () => {
    const f = rowFigures({ ...presa, laborQty: 1, laborUnit: "ore", laborIncluded: true }, ctx());
    expect(f).toMatchObject({ revenue: 145, laborInRow: 35, laborRateMissing: false });
  });
  it("manodopera inclusa senza prezzo proprio: vale il solo tempo", () => {
    const f = rowFigures({ quantity: 1, unit: null, unitPrice: null, materialCost: null, laborQty: 2, laborUnit: "ore", laborIncluded: true }, ctx());
    expect(f.revenue).toBe(70);
  });
  it("manodopera inclusa senza tariffa: importo nullo e avviso", () => {
    const f = rowFigures({ ...presa, laborQty: 1, laborUnit: "ore", laborIncluded: true }, ctx({ hourlyRate: null }));
    expect(f).toMatchObject({ revenue: null, laborRateMissing: true });
  });
  it("prezzo finale scritto: quantita' x prezzo finale, la manodopera non si aggiunge", () => {
    const row: PricedRow = { quantity: 40, unit: "mq", unitPrice: 5, materialCost: 2, finalPrice: 9, laborQty: 1, laborUnit: "giornate", laborIncluded: true };
    expect(rowFigures(row, ctx())).toMatchObject({ price: 9, source: "final", revenue: 360, laborInRow: null });
    expect(rowFigures({ ...row, quantity: 45 }, ctx()).revenue).toBe(405);
  });
  it("arrotonda ai centesimi", () => {
    expect(rowFigures({ quantity: 3, unit: "pz", unitPrice: 1.115, materialCost: null }, ctx()).revenue).toBe(3.35);
  });
});

describe("costsOf", () => {
  it("acquisti = quantita' x acquisto; manodopera = ore x costo orario", () => {
    expect(costsOf([presa], 25, 16)).toEqual({ materials: 16, labor: 400, cost: 416, laborWithoutCost: false, missingCost: [] });
  });
  it("ore sconosciute o senza costo orario: il margine si nasconde", () => {
    expect(costsOf([presa], 25, null).laborWithoutCost).toBe(true);
    expect(costsOf([presa], null, 4).laborWithoutCost).toBe(true);
  });
  it("senza ore il costo orario non serve: margine vero", () => {
    expect(costsOf([presa], null, 0)).toMatchObject({ materials: 16, labor: 0, laborWithoutCost: false });
  });
  it("a corpo senza quantita': l'acquisto conta una volta", () => {
    expect(costsOf([{ ...presa, quantity: null }], 25).materials).toBe(8);
  });
  it("vendita scritta senza acquisto: segnalata nel margine", () => {
    expect(costsOf([{ ...presa, materialCost: null, title: "Presa Schuko" }], 25).missingCost).toEqual(["Presa Schuko"]);
  });
  it("prezzo finale scritto senza acquisto: non segnalato (puo' essere solo lavoro)", () => {
    expect(costsOf([{ ...presa, materialCost: null, finalPrice: 60, title: "Presa" }], 25).missingCost).toEqual([]);
  });
  it("acquisto 0: noto, non segnalato", () => {
    expect(costsOf([{ ...presa, materialCost: 0, title: "Presa" }], 25).missingCost).toEqual([]);
  });
});
