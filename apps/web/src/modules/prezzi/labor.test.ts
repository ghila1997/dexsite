import { describe, expect, it } from "vitest";
import { NO_LABOR_TOTAL, generalLaborSum, hoursFromPrice, laborAddedSince, laborBucket, needsLaborTime, totalWithAdded, type LaborRow, type LaborTotal } from "./labor";

const ctx = { hourlyRate: 30, dailyRate: 200 };
const row = (r: Partial<LaborRow>): LaborRow => ({ kind: "material", unit: "pz", unitPrice: null, materialCost: null, quantity: 1, ...r });
const manual = (t: Partial<LaborTotal>): LaborTotal => ({ ...NO_LABOR_TOTAL, ...t });

describe("laborBucket", () => {
  it("un tempo vuoto o 0 non va da nessuna parte", () => {
    expect(laborBucket(row({ laborQty: null }))).toBe("none");
    expect(laborBucket(row({ laborQty: 0 }))).toBe("none");
  });
  it("fornitura e posa: il tempo sta nella riga", () => {
    expect(laborBucket(row({ laborQty: 1, laborUnit: "ore", laborIncluded: true }))).toBe("row");
  });
  it("un lavoro a misura col prezzo: il tempo conta solo per il margine", () => {
    expect(laborBucket(row({ kind: "work", unit: "mq", unitPrice: 9, laborQty: 1, laborUnit: "giornate" }))).toBe("priced");
  });
  it("altrimenti va nella manodopera generale; le spese mai", () => {
    expect(laborBucket(row({ laborQty: 2, laborUnit: "ore" }))).toBe("general");
    expect(laborBucket(row({ kind: "expense", laborQty: 2, laborUnit: "ore" }))).toBe("none");
  });
});

describe("needsLaborTime", () => {
  it("chiede il tempo solo se non e' stato detto (0 = sola fornitura)", () => {
    expect(needsLaborTime(row({ laborQty: null }))).toBe(true);
    expect(needsLaborTime(row({ laborQty: 0 }))).toBe(false);
    expect(needsLaborTime(row({ kind: "expense" }))).toBe(false);
  });
});

describe("totali", () => {
  const rows = [row({ laborQty: 1.5, laborUnit: "ore" }), row({ laborQty: 1, laborUnit: "giornate" }), row({ laborQty: 2, laborUnit: "ore", laborIncluded: true })];
  it("somma ore e giornate separate, senza le righe con posa compresa", () => {
    expect(generalLaborSum(rows)).toEqual({ hours: 1.5, days: 1 });
  });
  it("dal prezzo alle ore con la tariffa; senza tariffa non si sa", () => {
    expect(hoursFromPrice(300, 30)).toBe(10);
    expect(hoursFromPrice(300, null)).toBeNull();
  });
  it("ore arrivate dopo il totale scritto", () => {
    const total = manual({ qty: 6, unit: "ore", seenHours: 0.5, seenDays: 1 });
    expect(laborAddedSince(rows, total)).toEqual({ hours: 1, days: 0 });
    expect(laborAddedSince(rows, manual({ qty: 6, unit: "ore", seenHours: 1.5, seenDays: 1 }))).toBeNull();
    expect(laborAddedSince(rows, NO_LABOR_TOTAL)).toBeNull();
  });
  it("aggiungere: stessa unita' si somma, euro con la tariffa, unita' diverse no", () => {
    expect(totalWithAdded(manual({ qty: 6, unit: "ore" }), { hours: 2, days: 0 }, ctx)).toEqual({ qty: 8, price: null });
    expect(totalWithAdded(manual({ price: 300 }), { hours: 2, days: 0 }, ctx)).toEqual({ qty: null, price: 360 });
    expect(totalWithAdded(manual({ qty: 2, unit: "giornate" }), { hours: 2, days: 0 }, ctx)).toBeNull();
    expect(totalWithAdded(manual({ price: 300 }), { hours: 2, days: 0 }, { hourlyRate: null, dailyRate: 200 })).toBeNull();
  });
});
