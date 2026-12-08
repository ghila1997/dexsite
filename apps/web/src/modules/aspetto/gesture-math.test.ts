import { describe, expect, it } from "vitest";
import { dropIndex, intentOf, shiftOf, stepOf, swipeOpens } from "./gesture-math";

// Quattro righe alte 60, una sotto l'altra.
const slots = [0, 60, 120, 180].map((top) => ({ top, height: 60 }));

describe("dropIndex", () => {
  it("fermo: resta dov'e'", () => {
    expect(dropIndex(slots, 1, 0)).toBe(1);
  });
  it("supera il centro della vicina: prende il suo posto", () => {
    expect(dropIndex(slots, 0, 29)).toBe(0);
    expect(dropIndex(slots, 0, 31)).toBe(1);
    expect(dropIndex(slots, 3, -100)).toBe(1);
  });
  it("oltre i bordi: prima o ultima", () => {
    expect(dropIndex(slots, 1, -999)).toBe(0);
    expect(dropIndex(slots, 1, 999)).toBe(3);
  });
});

describe("shiftOf", () => {
  it("verso il basso le righe in mezzo salgono di un posto", () => {
    expect([0, 1, 2, 3].map((i) => shiftOf(i, 0, 2, 60))).toEqual([0, -60, -60, 0]);
  });
  it("verso l'alto scendono", () => {
    expect([0, 1, 2, 3].map((i) => shiftOf(i, 3, 1, 60))).toEqual([0, 60, 60, 0]);
  });
});

describe("stepOf", () => {
  it("e' la distanza dalla riga dopo, divisori compresi", () => {
    expect(stepOf([{ top: 0, height: 50 }, { top: 51, height: 70 }], 0)).toBe(51);
  });
  it("l'ultima usa la distanza dalla precedente", () => {
    expect(stepOf(slots, 3)).toBe(60);
  });
});

describe("swipeOpens", () => {
  it("abbastanza lontano o con uno scatto apre, poco e lento no", () => {
    expect(swipeOpens(-60, 0)).toBe(true);
    expect(swipeOpens(-30, -0.8)).toBe(true);
    expect(swipeOpens(-30, 0.1)).toBe(false);
    expect(swipeOpens(30, -0.8)).toBe(false);
  });
});

describe("intentOf", () => {
  it("in verticale e' la pagina che scorre", () => {
    expect(intentOf(3, 12)).toBe("scroll");
  });
  it("in orizzontale e' la riga", () => {
    expect(intentOf(-15, 4)).toBe("swipe");
  });
  it("pochi pixel: ancora niente", () => {
    expect(intentOf(4, 4)).toBe(null);
  });
});
