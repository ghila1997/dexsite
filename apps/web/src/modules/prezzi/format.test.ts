import { describe, expect, it } from "vitest";
import { formatEuro, formatPct, parseDecimal } from "./format";

describe("parseDecimal", () => {
  it("accetta virgola o punto", () => {
    expect(parseDecimal("12,50")).toBe(12.5);
    expect(parseDecimal(" 3.5 ")).toBe(3.5);
    expect(parseDecimal("1.250,50")).toBe(1250.5);
  });
  it("vuoto = null, testo non numerico = undefined", () => {
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("   ")).toBeNull();
    expect(parseDecimal("abc")).toBeUndefined();
  });
  it("i negativi non sono ammessi", () => {
    expect(parseDecimal("-5")).toBeUndefined();
  });
});

describe("formatEuro / formatPct", () => {
  it("euro in italiano", () => {
    expect(formatEuro(1250.5).replace(/\s/g, " ")).toBe("1.250,50 €");
  });
  it("percentuale senza decimali", () => {
    expect(formatPct(0.6034)).toBe("60%");
  });
});
