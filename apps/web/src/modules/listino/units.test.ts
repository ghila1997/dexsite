import { describe, expect, it } from "vitest";
import { normalizeUnit, sameUnit } from "./units";

describe("sameUnit", () => {
  it("riconosce le stesse unita' scritte in modi diversi", () => {
    expect(sameUnit("mq", "m2")).toBe(true);
    expect(sameUnit("Litri", "l")).toBe(true);
    expect(sameUnit("pz", "cad.")).toBe(true);
  });
  it("unita' diverse: no", () => {
    expect(sameUnit("mq", "l")).toBe(false);
    expect(sameUnit("ore", "pz")).toBe(false);
  });
  it("se una manca, si'", () => {
    expect(sameUnit(null, "l")).toBe(true);
    expect(sameUnit("mq", "")).toBe(true);
  });
  it("normalizeUnit", () => {
    expect(normalizeUnit(" Metri Quadri ")).toBe("mq");
    expect(normalizeUnit("")).toBeNull();
  });
});
