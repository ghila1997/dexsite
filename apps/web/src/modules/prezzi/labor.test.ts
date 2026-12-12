import { describe, expect, it } from "vitest";
import { NO_LABOR_TOTAL, generalLaborSum, hoursFromPrice, laborAddedSince, laborAmount, laborBucket, laborLine, needsLaborTime, toHours, totalWithAdded, workDaysNote, workTimeText, type LaborRow, type LaborTotal } from "./labor";

const ctx = { hourlyRate: 30 };
const row = (r: Partial<LaborRow>): LaborRow => ({ unit: "pz", unitPrice: null, materialCost: null, quantity: 1, ...r });
const manual = (t: Partial<LaborTotal>): LaborTotal => ({ ...NO_LABOR_TOTAL, ...t });

describe("laborBucket", () => {
  it("un tempo vuoto o 0 non va da nessuna parte", () => {
    expect(laborBucket(row({ laborQty: null }))).toBe("none");
    expect(laborBucket(row({ laborQty: 0 }))).toBe("none");
  });
  it("fornitura e posa: il tempo sta nella riga", () => {
    expect(laborBucket(row({ laborQty: 1, laborUnit: "ore", laborIncluded: true }))).toBe("row");
  });
  it("con il prezzo finale scritto: il tempo conta solo per il margine (anche se inclusa)", () => {
    expect(laborBucket(row({ unit: "mq", finalPrice: 9, laborQty: 1, laborUnit: "giornate" }))).toBe("priced");
    expect(laborBucket(row({ unit: "mq", finalPrice: 9, laborQty: 1, laborUnit: "ore", laborIncluded: true }))).toBe("priced");
  });
  it("altrimenti va nella manodopera generale, anche con la vendita scritta", () => {
    expect(laborBucket(row({ laborQty: 2, laborUnit: "ore" }))).toBe("general");
    expect(laborBucket(row({ unitPrice: 9, laborQty: 2, laborUnit: "ore" }))).toBe("general");
  });
});

describe("needsLaborTime", () => {
  it("chiede il tempo solo se non e' stato detto (0 = sola fornitura)", () => {
    expect(needsLaborTime(row({ laborQty: null }))).toBe(true);
    expect(needsLaborTime(row({ laborQty: 0 }))).toBe(false);
    expect(needsLaborTime(row({ finalPrice: 360 }))).toBe(false);
  });
});

describe("totali", () => {
  const rows = [row({ laborQty: 1.5, laborUnit: "ore" }), row({ laborQty: 1, laborUnit: "giornate" }), row({ laborQty: 2, laborUnit: "ore", laborIncluded: true })];
  it("tutto in ore: una giornata conta 8 ore; le righe con posa compresa non entrano", () => {
    expect(toHours(1, "giornate")).toBe(8);
    expect(generalLaborSum(rows)).toBe(9.5);
  });
  it("una sola tariffa, a ora", () => {
    expect(laborAmount(row({ laborQty: 1, laborUnit: "giornate" }), ctx)).toBe(240);
    expect(laborLine(rows, null, ctx)).toEqual({ qty: 9.5, unit: "ore", unitPrice: 30, amount: 285 });
  });
  it("dal prezzo alle ore con la tariffa; senza tariffa non si sa", () => {
    expect(hoursFromPrice(300, 30)).toBe(10);
    expect(hoursFromPrice(300, null)).toBeNull();
  });
  it("ore arrivate dopo il totale scritto", () => {
    expect(laborAddedSince(rows, manual({ qty: 6, unit: "ore", seenHours: 8.5 }))).toBe(1);
    expect(laborAddedSince(rows, manual({ qty: 6, unit: "ore", seenHours: 9.5 }))).toBeNull();
    expect(laborAddedSince(rows, NO_LABOR_TOTAL)).toBeNull();
  });
  it("aggiungere si puo' sempre: in ore, in euro con la tariffa; le giornate diventano ore", () => {
    expect(totalWithAdded(manual({ qty: 6, unit: "ore" }), 2, ctx)).toEqual({ qty: 8, unit: "ore", price: null });
    expect(totalWithAdded(manual({ qty: 2, unit: "giornate" }), 3, ctx)).toEqual({ qty: 19, unit: "ore", price: null });
    expect(totalWithAdded(manual({ price: 300 }), 2, ctx)).toEqual({ qty: null, unit: null, price: 360 });
    expect(totalWithAdded(manual({ price: 300 }), 2, { hourlyRate: null })).toBeNull();
  });
});

describe("il tempo in giornate", () => {
  it("sotto le 8 ore in ore, poi giornate con le ore tra parentesi", () => {
    expect(workTimeText(3)).toBe("3 ore");
    expect(workTimeText(8)).toBe("1 giornata (8 ore)");
    expect(workTimeText(11)).toBe("1 giornata e 3 ore (11 ore)");
    expect(workTimeText(160)).toBe("20 giornate (160 ore)");
    expect(workTimeText(9.5)).toBe("1 giornata e 1,5 ore (9,5 ore)");
  });
  it("sotto la riga del preventivo: le giornate da 8 ore", () => {
    expect(workDaysNote(3)).toBeNull();
    expect(workDaysNote(160)).toBe("pari a 20 giornate da 8 ore");
    expect(workDaysNote(12)).toBe("pari a 1,5 giornate da 8 ore");
  });
});

describe("tariffa della riga", () => {
  it("con la posa inclusa vale la tariffa della riga, altrimenti quella delle impostazioni", () => {
    expect(laborAmount(row({ laborQty: 2, laborUnit: "ore", laborIncluded: true, laborRate: 45 }), ctx)).toBe(90);
    expect(laborAmount(row({ laborQty: 2, laborUnit: "ore", laborIncluded: false, laborRate: 45 }), ctx)).toBe(60);
    expect(laborAmount(row({ laborQty: 2, laborUnit: "ore", laborIncluded: true, laborRate: null }), ctx)).toBe(60);
  });
  it("la tariffa della riga basta anche senza tariffa nelle impostazioni", () => {
    expect(laborAmount(row({ laborQty: 1, laborUnit: "giornate", laborIncluded: true, laborRate: 35 }), { hourlyRate: null })).toBe(280);
  });
});
