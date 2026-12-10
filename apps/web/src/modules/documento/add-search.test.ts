import { describe, expect, it } from "vitest";
import type { CatalogEntry } from "@/modules/listino/types";
import { searchCatalog, similarEntries, stepQuantity } from "./add-search";

const entry = (name: string, synonyms: string[] = []): CatalogEntry => ({ id: name, name, kind: "material", unit: "l", price: 10, materialCost: null, includedMaterial: null, materialIncluded: false, synonyms });

const catalog = [
  entry("Pittura lavabile", ["idropittura"]),
  entry("Antimuffa pittura"),
  entry("Stucco in pasta"),
  entry("Pittura al quarzo"),
];

describe("ricerca nel listino", () => {
  it("prima chi comincia con quello scritto, poi chi lo contiene in una parola", () => {
    expect(searchCatalog(catalog, "pitt").map((e) => e.name)).toEqual(["Pittura al quarzo", "Pittura lavabile", "Antimuffa pittura"]);
  });

  it("trova anche dai sinonimi, senza badare a maiuscole e spazi", () => {
    expect(searchCatalog(catalog, "  IDRO ").map((e) => e.name)).toEqual(["Pittura lavabile"]);
  });

  it("piu' parole: tutte devono esserci", () => {
    expect(searchCatalog(catalog, "pittura quarzo").map((e) => e.name)).toEqual(["Pittura al quarzo"]);
  });

  it("niente in comune: nessuna proposta", () => {
    expect(searchCatalog(catalog, "piastrelle")).toEqual([]);
  });

  it("campo vuoto: tutto il listino in ordine di nome", () => {
    expect(searchCatalog(catalog, "").map((e) => e.name)).toEqual(["Antimuffa pittura", "Pittura al quarzo", "Pittura lavabile", "Stucco in pasta"]);
  });
});

describe("quantita' con − e +", () => {
  it("passi interi sopra l'uno, mezzi sotto; mai sotto zero", () => {
    expect(stepQuantity(null, 1)).toBe(0.5);
    expect(stepQuantity(0.5, 1)).toBe(1);
    expect(stepQuantity(1, 1)).toBe(2);
    expect(stepQuantity(2.5, 1)).toBe(3);
    expect(stepQuantity(2.5, -1)).toBe(2);
    expect(stepQuantity(1, -1)).toBe(0.5);
    expect(stepQuantity(0, -1)).toBe(0);
  });
});

describe("voci simili al titolo della riga", () => {
  const listino = [entry("Presa Schuko", ["presa tedesca"]), entry("Punto luce"), entry("Pittura lavabile"), entry("Presa USB doppia")];

  it("parole con lo stesso inizio, prima chi ne ha di piu'", () => {
    expect(similarEntries(listino, "Prese tedesche in cucina").map((e) => e.name)).toEqual(["Presa Schuko", "Presa USB doppia"]);
  });

  it("parole corte o di riempimento non contano", () => {
    expect(similarEntries(listino, "Posa di un led")).toEqual([]);
  });
});
