import { describe, expect, it } from "vitest";
import { materialPerUnit, materialTotal } from "./material-cost";

describe("materiale dentro la manodopera: in totale", () => {
  it("80 € per 30 mq si salva per mq e torna 80", () => {
    const per = materialPerUnit(80, 30, false) as number;
    expect(per).toBeCloseTo(2.6667, 4);
    expect(materialTotal(per, 30)).toBe(80);
  });
  it("senza quantita' a misura: a corpo", () => {
    expect(materialPerUnit(50, null, false)).toBe(50);
    expect(materialTotal(50, null)).toBe(50);
  });
  it("a ore senza ore: servono le ore", () => {
    expect(materialPerUnit(20, null, true)).toBe("need_quantity");
  });
  it("vuoto resta vuoto; 0 vale", () => {
    expect(materialPerUnit(null, 3, false)).toBeNull();
    expect(materialPerUnit(0, 3, false)).toBe(0);
    expect(materialTotal(null, 3)).toBeNull();
  });
});
