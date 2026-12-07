import { describe, expect, it } from "vitest";
import { findExactMatch, normalizeName, withSynonym } from "./synonyms";
import type { CatalogEntry } from "./types";

const entry = (over: Partial<CatalogEntry> & { id: string; name: string }): CatalogEntry => ({
  unit: "pz",
  price: 50,
  materialCost: null,
  kind: "work",
  includedMaterial: null,
  materialIncluded: false,
  synonyms: [],
  ...over,
});

describe("normalizeName", () => {
  it("ignora maiuscole, spazi e punteggiatura ai bordi", () => {
    expect(normalizeName("  Presa  SCHUKO. ")).toBe("presa schuko");
  });
});

describe("findExactMatch", () => {
  const catalog = [entry({ id: "a", name: "Faretto a incasso", kind: "work", synonyms: ["faretto", "spot"] }), entry({ id: "b", name: "Presa schuko" })];
  it("trova per nome o per sinonimo, senza badare a maiuscole", () => {
    expect(findExactMatch(catalog, "presa Schuko")?.id).toBe("b");
    expect(findExactMatch(catalog, "Faretto")?.id).toBe("a");
  });
  it("nessuna corrispondenza esatta: undefined (niente somiglianze)", () => {
    expect(findExactMatch(catalog, "Faretti")).toBeUndefined();
    expect(findExactMatch(catalog, "")).toBeUndefined();
  });
});

describe("withSynonym", () => {
  it("aggiunge il nome detto come sinonimo", () => {
    expect(withSynonym(entry({ id: "a", name: "Faretto a incasso" }), "faretto")).toEqual(["faretto"]);
  });
  it("niente da aggiungere se e' il nome stesso, se c'e' gia' o se e' vuoto", () => {
    expect(withSynonym(entry({ id: "a", name: "Faretto" }), " faretto ")).toBeNull();
    expect(withSynonym(entry({ id: "a", name: "X", kind: "work", synonyms: ["Spot"] }), "spot")).toBeNull();
    expect(withSynonym(entry({ id: "a", name: "X" }), "  ")).toBeNull();
  });
  it("massimo 20 sinonimi per voce", () => {
    const many = Array.from({ length: 20 }, (_, i) => `s${i}`);
    expect(withSynonym(entry({ id: "a", name: "X", synonyms: many }), "nuovo")).toBeNull();
  });
});
