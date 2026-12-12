import { describe, expect, it } from "vitest";
import { catalogPatchFromRow, type RowValues } from "./catalog-sync";

const row = (p: Partial<RowValues>): RowValues => ({
  unit: "pz",
  unitPrice: 55,
  materialCost: null,
  ...p,
});

describe("catalogPatchFromRow: aggiorna anche nel listino", () => {
  it("copia vendita, acquisto e unita'; il nome no", () => {
    const r = catalogPatchFromRow(row({ unitPrice: 60, unit: "mq" }));
    expect(r).toEqual({
      patch: { unit: "mq", price: 60, material_cost: null },
    });
    expect("patch" in r && "name" in r.patch).toBe(false);
  });

  it("l'acquisto passa anche senza vendita", () => {
    expect(catalogPatchFromRow(row({ unitPrice: null, materialCost: 10 }))).toMatchObject({ patch: { price: null, material_cost: 10 } });
  });
});
