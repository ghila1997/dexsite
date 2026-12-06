import { describe, expect, it } from "vitest";
import { catalogPatchFromRow } from "./sync";

describe("catalogPatchFromRow", () => {
  it("copia prezzo d'acquisto, vendita e unita' come sulla riga", () => {
    expect(catalogPatchFromRow({ unitPrice: null, materialCost: 11, unit: "l" })).toEqual({ price: null, material_cost: 11, unit: "l" });
  });
  it("non tocca nome, sinonimi ne' ore", () => {
    expect(Object.keys(catalogPatchFromRow({ unitPrice: 5, materialCost: null, unit: null })).sort()).toEqual(["material_cost", "price", "unit"]);
  });
});
