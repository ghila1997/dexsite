import { describe, expect, it } from "vitest";
import { applyRounding, effectivePrice, isLaborUnit, isOtherUnitLabor, type PricingContext } from "./pricing";

const ctx = (over: Partial<PricingContext> = {}): PricingContext => ({
  markup: null,
  rate: 35,
  laborUnit: "hour",
  rounding: "cent",
  ...over,
});

const row = (over: Partial<{ unit: string | null; unitPrice: number | null; materialCost: number | null }> = {}) => ({
  unit: null,
  unitPrice: null,
  materialCost: null,
  ...over,
});

describe("isLaborUnit", () => {
  it("riconosce le ore, maiuscole e spazi a parte", () => {
    for (const u of ["ore", "Ore ", "ora", "h", " H", "ORE"]) expect(isLaborUnit(u, "hour")).toBe(true);
  });
  it("riconosce le giornate", () => {
    for (const u of ["giorni", "giorno", "giornate", "Giornata", "gg"]) expect(isLaborUnit(u, "day")).toBe(true);
  });
  it("non confonde unita' simili o dell'altra scala", () => {
    for (const u of ["hm", "mh", "orecchio", "mq", "", null]) expect(isLaborUnit(u, "hour")).toBe(false);
    expect(isLaborUnit("ore", "day")).toBe(false);
    expect(isLaborUnit("giorni", "hour")).toBe(false);
  });
});

describe("isOtherUnitLabor", () => {
  it("ore in un lavoro a giornate, senza prezzo ne' acquisto", () => {
    expect(isOtherUnitLabor(row({ unit: "ore" }), "day")).toBe(true);
    expect(isOtherUnitLabor(row({ unit: "giornate" }), "hour")).toBe(true);
  });
  it("non scatta sull'unita' giusta, con prezzo scritto o con acquisto", () => {
    expect(isOtherUnitLabor(row({ unit: "ore" }), "hour")).toBe(false);
    expect(isOtherUnitLabor(row({ unit: "ore", unitPrice: 40 }), "day")).toBe(false);
    expect(isOtherUnitLabor(row({ unit: "ore", materialCost: 5 }), "day")).toBe(false);
    expect(isOtherUnitLabor(row({ unit: "mq" }), "day")).toBe(false);
  });
});

describe("applyRounding", () => {
  it("arrotonda al valore piu' vicino", () => {
    expect(applyRounding(12.374, "cent")).toBe(12.37);
    expect(applyRounding(12.37, "ten_cents")).toBe(12.4);
    expect(applyRounding(12.34, "ten_cents")).toBe(12.3);
    expect(applyRounding(12.37, "euro")).toBe(12);
    expect(applyRounding(12.5, "euro")).toBe(13);
  });
  it("non sbaglia per i decimali in virgola mobile", () => {
    expect(applyRounding(1.005, "cent")).toBe(1.01);
    expect(applyRounding(12.35, "ten_cents")).toBe(12.4);
  });
});

describe("effectivePrice", () => {
  it("il prezzo scritto vince su tutto ed e' fisso", () => {
    expect(effectivePrice(row({ unitPrice: 12, materialCost: 10, unit: "ore" }), ctx({ markup: 50 }))).toEqual({ price: 12, source: "written" });
  });
  it("voce nell'unita' della manodopera: tariffa", () => {
    expect(effectivePrice(row({ unit: "ore" }), ctx())).toEqual({ price: 35, source: "rate" });
    expect(effectivePrice(row({ unit: "giornate" }), ctx({ rate: 250, laborUnit: "day" }))).toEqual({ price: 250, source: "rate" });
  });
  it("senza tariffa una voce a ore resta senza prezzo", () => {
    expect(effectivePrice(row({ unit: "ore" }), ctx({ rate: null }))).toEqual({ price: null, source: null });
  });
  it("con costo d'acquisto: acquisto + ricarico (anche se l'unita' e' a ore)", () => {
    expect(effectivePrice(row({ materialCost: 10 }), ctx({ markup: 25 }))).toEqual({ price: 12.5, source: "markup" });
    expect(effectivePrice(row({ materialCost: 10, unit: "ore" }), ctx({ markup: 25 }))).toEqual({ price: 12.5, source: "markup" });
  });
  it("ricarico vuoto = materiale al costo", () => {
    expect(effectivePrice(row({ materialCost: 6.47 }), ctx())).toEqual({ price: 6.47, source: "markup" });
  });
  it("l'arrotondamento vale solo per i prezzi calcolati", () => {
    expect(effectivePrice(row({ materialCost: 6.47 }), ctx({ markup: 30, rounding: "ten_cents" })).price).toBe(8.4);
    expect(effectivePrice(row({ materialCost: 6.47 }), ctx({ markup: 30, rounding: "euro" })).price).toBe(8);
    expect(effectivePrice(row({ unitPrice: 8.41 }), ctx({ rounding: "euro" })).price).toBe(8.41);
    expect(effectivePrice(row({ unit: "ore" }), ctx({ rate: 32.5, rounding: "euro" })).price).toBe(32.5);
  });
  it("niente prezzo, niente costo: senza prezzo", () => {
    expect(effectivePrice(row({ unit: "mq" }), ctx({ markup: 30 }))).toEqual({ price: null, source: null });
  });
});
