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
    expect(costsOf([presa, ore], 25)).toEqual({ materials: 16, labor: 400, expenses: 0, cost: 416, laborWithoutCost: false, missingCost: [] });
  });
  it("una giornata costa 8 ore", () => {
    expect(costsOf([{ ...ore, quantity: 3, unit: "giornate" }], 25).labor).toBe(600);
  });
  it("lavoro senza ore: nessun costo", () => {
    expect(costsOf([{ ...ore, quantity: null }], 25)).toEqual({ materials: 0, labor: 0, expenses: 0, cost: 0, laborWithoutCost: false, missingCost: [] });
  });
  it("lavoro a tempo senza costo orario: il margine si nasconde (laborWithoutCost), nessun avviso", () => {
    expect(costsOf([ore], null).laborWithoutCost).toBe(true);
  });
  it("solo materiali senza costo orario: margine vero", () => {
    expect(costsOf([presa], null)).toEqual({ materials: 16, labor: 0, expenses: 0, cost: 16, laborWithoutCost: false, missingCost: [] });
  });
  it("a corpo senza quantita': il materiale conta una volta", () => {
    expect(costsOf([{ ...presa, quantity: null }], null).materials).toBe(8);
  });
});

describe("tipi di voce nei costi", () => {
  it("manodopera senza materiale: nessun costo da chiedere, il prezzo e' il lavoro", () => {
    const c = costsOf([{ quantity: 3, unit: "pz", unitPrice: 55, materialCost: null, kind: "work", title: "Presa Schuko" }], 25);
    expect(c.missingCost).toEqual([]);
    expect(c.cost).toBe(0);
  });
  it("manodopera con materiale senza il suo costo: segnalata", () => {
    const c = costsOf([{ quantity: 30, unit: "mq", unitPrice: 9, materialCost: null, kind: "work", materialIncluded: true, title: "Tinteggio" }], 25);
    expect(c.missingCost).toEqual(["Tinteggio"]);
  });
  it("manodopera a ore con materiale: costo orario piu' il materiale", () => {
    const c = costsOf([{ quantity: 2, unit: "ore", unitPrice: null, materialCost: 5, kind: "labor", materialIncluded: true, title: "Silicone" }], 25);
    expect(c).toMatchObject({ labor: 50, materials: 10, cost: 60, missingCost: [] });
  });
  it("manodopera a ore con materiale: resta a tariffa, il costo del materiale non diventa il prezzo", () => {
    const f = rowFigures({ quantity: 2, unit: "ore", unitPrice: null, materialCost: 5, kind: "labor", materialIncluded: true }, ctx({ markup: 30 }));
    expect(f).toMatchObject({ price: 35, source: "rate", laborKind: "hour" });
  });
  it("costo scritto 0: noto, non segnalato", () => {
    expect(costsOf([{ quantity: 1, unit: "pz", unitPrice: 120, materialCost: 0, kind: "work", title: "Rubinetto" }], 25).missingCost).toEqual([]);
  });
  it("spesa: costa quanto si fa pagare, senza ricarico", () => {
    const smaltimento: PricedRow = { quantity: 2, unit: "viaggi", unitPrice: 80, materialCost: null, kind: "expense", title: "Smaltimento" };
    expect(costsOf([smaltimento], 25)).toMatchObject({ expenses: 160, cost: 160, missingCost: [] });
  });
  it("spesa con costo: al cliente al costo, mai con il ricarico", () => {
    const f = rowFigures({ quantity: 1, unit: null, unitPrice: null, materialCost: 50, kind: "expense" }, ctx({ markup: 30 }));
    expect(f).toMatchObject({ price: 50, source: "cost" });
  });
  it("manodopera a ore: costo orario, non segnalata anche se di tipo lavorazione", () => {
    expect(costsOf([{ ...ore, kind: "work", title: "Soffitto" }], 25)).toMatchObject({ labor: 400, missingCost: [] });
  });
  it("lavorazione con il solo costo del materiale: da prezzare, il costo non diventa il prezzo", () => {
    const f = rowFigures({ quantity: 3, unit: "pz", unitPrice: null, materialCost: 8, kind: "work" }, ctx({ markup: 30 }));
    expect(f).toMatchObject({ price: null, revenue: null });
  });
  it("materiale con solo il prezzo al cliente: segnalato", () => {
    expect(costsOf([{ quantity: 3, unit: "l", unitPrice: 12, materialCost: null, kind: "material", title: "Pittura" }], 25).missingCost).toEqual(["Pittura"]);
  });
});
