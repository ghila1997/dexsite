import { describe, expect, it } from "vitest";
import { applyRounding, effectivePrice, laborKind, laborUnitOf, startingLaborUnit, type PricingContext } from "./pricing";

const ctx = (over: Partial<PricingContext> = {}): PricingContext => ({
  markup: null,
  hourlyRate: 40,
  dailyRate: 250,
  rounding: "cent",
  ...over,
});

const row = (over: Partial<{ unit: string | null; unitPrice: number | null; materialCost: number | null }> = {}) => ({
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
  it("con un costo d'acquisto la riga non e' manodopera", () => {
    expect(laborKind(row({ unit: "ore", materialCost: 5 }))).toBeNull();
    expect(laborKind(row({ unit: "ore" }))).toBe("hour");
  });
});

describe("startingLaborUnit", () => {
  it("giornate se c'e' la tariffa a giornata, altrimenti ore", () => {
    expect(startingLaborUnit({ hourlyRate: null, dailyRate: 250 })).toBe("day");
    expect(startingLaborUnit({ hourlyRate: 40, dailyRate: 250 })).toBe("day");
    expect(startingLaborUnit({ hourlyRate: 40, dailyRate: null })).toBe("hour");
    expect(startingLaborUnit({ hourlyRate: null, dailyRate: null })).toBe("hour");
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
  it("la tariffa si sceglie dall'unita' della riga, senza convertire", () => {
    expect(effectivePrice(row({ unit: "ore" }), ctx())).toEqual({ price: 40, source: "rate" });
    expect(effectivePrice(row({ unit: "giornate" }), ctx())).toEqual({ price: 250, source: "rate" });
  });
  it("tariffa mancante per quell'unita': senza prezzo (mai convertita dall'altra)", () => {
    expect(effectivePrice(row({ unit: "ore" }), ctx({ hourlyRate: null }))).toEqual({ price: null, source: null });
    expect(effectivePrice(row({ unit: "giorni" }), ctx({ dailyRate: null }))).toEqual({ price: null, source: null });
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
    expect(effectivePrice(row({ unit: "ore" }), ctx({ hourlyRate: 32.5, rounding: "euro" })).price).toBe(32.5);
  });
  it("niente prezzo, niente costo: senza prezzo", () => {
    expect(effectivePrice(row({ unit: "mq" }), ctx({ markup: 30 }))).toEqual({ price: null, source: null });
  });
});
