import { describe, expect, it } from "vitest";
import { homeHref, parseHomeFilter } from "./home-href";

describe("parseHomeFilter", () => {
  it("accetta gli stati e da sollecitare", () => {
    expect(parseHomeFilter("sent")).toBe("sent");
    expect(parseHomeFilter("sollecitare")).toBe("sollecitare");
  });
  it("ignora il resto", () => {
    expect(parseHomeFilter("boh")).toBeNull();
    expect(parseHomeFilter(undefined)).toBeNull();
  });
});

describe("homeHref", () => {
  it("tiene ricerca e filtro", () => {
    expect(homeHref(" rossi ", "sollecitare")).toBe("/app?q=rossi&stato=sollecitare");
    expect(homeHref("", null)).toBe("/app");
  });
});
