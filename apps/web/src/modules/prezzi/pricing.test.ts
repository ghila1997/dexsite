import { describe, expect, it } from "vitest";
import { applyRounding, effectivePrice, isBelowCost, laborUnitOf, type PricingContext } from "./pricing";

const ctx = (over: Partial<PricingContext> = {}): PricingContext => ({
  markup: null,
  hourlyRate: 40,
  rounding: "cent",
  ...over,
});

const row = (over: Partial<{ unit: string | null; unitPrice: number | null; materialCost: number | null; finalPrice: number | null }> = {}) => ({
  unit: null,
  unitPrice: null,
  materialCost: null,
  ...over,
});

describe("laborUnitOf", () => {
  it("riconosce ore e giornate, maiuscole e spazi a parte", () => {
    for (const u of ["ore", "Ore ", "ora", "h", " H"]) expect(laborUnitOf(u)).toBe("hour");
    for (const u of ["giorni", "giorno", "giornate", "Giornata", "gg"]) expect(laborUnitOf(u)).toBe("day");
  });
  it("non confonde unita' simili", () => {
    for (const u of ["hm", "mh", "orecchio", "mq", "", null]) expect(laborUnitOf(u)).toBeNull();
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
    expect(applyRounding(1234.565, "cent")).toBe(1234.57);
    expect(applyRounding(10.075, "cent")).toBe(10.08);
  });
});

describe("effectivePrice", () => {
  it("il prezzo finale scritto vince su tutto (tutto compreso)", () => {
    expect(effectivePrice(row({ finalPrice: 9, unitPrice: 12, materialCost: 10 }), ctx({ markup: 50 }))).toEqual({ price: 9, source: "final" });
  });
  it("la vendita scritta vince su acquisto + ricarico ed e' fissa", () => {
    expect(effectivePrice(row({ unitPrice: 12, materialCost: 10 }), ctx({ markup: 50 }))).toEqual({ price: 12, source: "written" });
  });
  it("le ore non fanno il prezzo della voce: senza acquisto ne' vendita resta senza prezzo", () => {
    expect(effectivePrice(row({ unit: "ore" }), ctx())).toEqual({ price: null, source: null });
  });
  it("con l'acquisto: acquisto + ricarico", () => {
    expect(effectivePrice(row({ materialCost: 10 }), ctx({ markup: 25 }))).toEqual({ price: 12.5, source: "markup" });
  });
  it("ricarico vuoto = materiale al costo", () => {
    expect(effectivePrice(row({ materialCost: 6.47 }), ctx())).toEqual({ price: 6.47, source: "markup" });
  });
  it("l'arrotondamento vale solo per i prezzi calcolati", () => {
    expect(effectivePrice(row({ materialCost: 6.47 }), ctx({ markup: 30, rounding: "ten_cents" })).price).toBe(8.4);
    expect(effectivePrice(row({ materialCost: 6.47 }), ctx({ markup: 30, rounding: "euro" })).price).toBe(8);
    expect(effectivePrice(row({ unitPrice: 8.41 }), ctx({ rounding: "euro" })).price).toBe(8.41);
    expect(effectivePrice(row({ finalPrice: 8.41 }), ctx({ rounding: "euro" })).price).toBe(8.41);
  });
  it("niente prezzo, niente costo: senza prezzo", () => {
    expect(effectivePrice(row({ unit: "mq" }), ctx({ markup: 30 }))).toEqual({ price: null, source: null });
  });
});

describe("acquisto: il minimo per non andare in perdita", () => {
  const base = { unit: "pz", unitPrice: null, materialCost: null };
  it("sotto il costo: prezzo minore dell'acquisto", () => {
    expect(isBelowCost({ ...base, materialCost: 10 }, 9.99)).toBe(true);
    expect(isBelowCost({ ...base, materialCost: 10 }, 10)).toBe(false);
    expect(isBelowCost({ ...base, materialCost: 2.67 }, 2)).toBe(true);
    expect(isBelowCost({ ...base, materialCost: 10 }, null)).toBe(false);
  });
  it("al costo con arrotondamento all'euro: per eccesso, mai sotto l'acquisto", () => {
    const r = { unit: "pz", unitPrice: null, materialCost: 2.4 };
    expect(effectivePrice(r, ctx({ markup: null, rounding: "euro" }))).toMatchObject({ price: 3, source: "markup" });
    expect(effectivePrice(r, ctx({ markup: null, rounding: "cent" }))).toMatchObject({ price: 2.4 });
  });
});
