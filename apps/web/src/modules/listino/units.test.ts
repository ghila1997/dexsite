import { describe, expect, it } from "vitest";
import { normalizeUnit, perUnit, priceLabel, sameUnit, unitsFor } from "./units";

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

  it("solo unita' della lista: quello che si conta e' pz, sconosciuta = nessuna", () => {
    expect(normalizeUnit("Mq")).toBe("mq");
    expect(normalizeUnit("sacchi")).toBe("pz");
    expect(normalizeUnit("punti luce")).toBe("pz");
    expect(normalizeUnit("m³")).toBe("mc");
    expect(normalizeUnit("boh")).toBeNull();
  });
  it("il prezzo dice l'unita' con le sigle ufficiali: €/m², €/ora, € a corpo", () => {
    expect(priceLabel("mq")).toBe("€/m²");
    expect(priceLabel("ml")).toBe("€/m");
    expect(priceLabel("pezzi")).toBe("€/pz");
    expect(priceLabel(null)).toBe("€ a corpo");
    expect(perUnit("ore")).toBe("/ora");
    expect(perUnit("giornate")).toBe("/giornata");
    expect(priceLabel("mq")).not.toContain("mq");
  });

  it("ogni tipo offre solo le sue unita'", () => {
    expect(unitsFor("work")).not.toContain("l");
    expect(unitsFor("work")).not.toContain("ore");
    expect(unitsFor("work", true)).toContain("giornate");
    expect(unitsFor("material")).toContain("kg");
    expect(unitsFor("material")).not.toContain("giornate");
    expect(unitsFor("expense")).toContain("giornate");
    expect(unitsFor("expense")).toContain("mc");
  });
});
