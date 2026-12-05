import { describe, expect, it } from "vitest";
import { rowFigures, summarize } from "./calc";

const base = {
  zone: "items" as const,
  excluded: false,
  quantity: 2 as number | null,
  unitPrice: 55 as number | null,
  materialCost: 8 as number | null,
  laborHours: 0.5 as number | null,
};

describe("rowFigures", () => {
  it("quantita' x prezzo, materiali e manodopera", () => {
    expect(rowFigures(base, 30)).toEqual({ qty: 2, revenue: 110, materials: 16, labor: 30 });
  });
  it("senza quantita' vale 1 (voce a corpo)", () => {
    expect(rowFigures({ ...base, quantity: null }, 30).revenue).toBe(55);
  });
  it("senza prezzo: ricavo nullo; senza costo orario: manodopera nulla", () => {
    const f = rowFigures({ ...base, unitPrice: null }, null);
    expect(f.revenue).toBeNull();
    expect(f.labor).toBeNull();
    expect(f.materials).toBe(16);
  });
  it("arrotonda ai centesimi", () => {
    expect(rowFigures({ ...base, quantity: 3, unitPrice: 0.1 }, null).revenue).toBe(0.3);
  });
});

describe("summarize", () => {
  it("somma solo le voci di preventivo non escluse", () => {
    const s = summarize(
      [
        base,
        { ...base, excluded: true },
        { ...base, zone: "tasks" as const },
        { ...base, unitPrice: null, materialCost: null, laborHours: null },
      ],
      30,
    );
    expect(s).toEqual({
      revenue: 110,
      materials: 16,
      labor: 30,
      cost: 46,
      margin: 64,
      marginPct: 64 / 110,
      unpriced: 1,
      missingHourlyCost: false,
    });
  });
  it("segnala quando mancano il costo orario o i prezzi", () => {
    const s = summarize([{ ...base, unitPrice: null }], null);
    expect(s.missingHourlyCost).toBe(true);
    expect(s.unpriced).toBe(1);
    expect(s.marginPct).toBeNull();
  });
  it("nessuna voce: tutto a zero", () => {
    expect(summarize([], 30)).toMatchObject({ revenue: 0, cost: 0, margin: 0, marginPct: null, unpriced: 0 });
  });
});
