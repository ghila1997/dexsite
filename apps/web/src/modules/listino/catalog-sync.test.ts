import { describe, expect, it } from "vitest";
import { catalogPatchFromRow, type RowValues } from "./catalog-sync";

const row = (p: Partial<RowValues>): RowValues => ({
  kind: "work",
  unit: "pz",
  unitPrice: 55,
  materialCost: null,
  materialIncluded: false,
  includedMaterial: null,
  ...p,
});

describe("catalogPatchFromRow: aggiorna anche nel listino", () => {
  it("copia prezzo, unita' e tipo; il nome no", () => {
    const r = catalogPatchFromRow(row({ unitPrice: 60, unit: "mq" }));
    expect(r).toEqual({
      patch: { kind: "work", unit: "mq", price: 60, material_cost: null, material_included: false, included_material: null },
    });
    expect("patch" in r && "name" in r.patch).toBe(false);
  });

  it("manodopera con materiale: costo e nome del materiale", () => {
    const r = catalogPatchFromRow(row({ materialCost: 2, materialIncluded: true, includedMaterial: "pittura bianca" }));
    expect(r).toMatchObject({ patch: { material_cost: 2, material_included: true, included_material: "pittura bianca" } });
  });

  it("manodopera senza materiale: niente costo, anche se ne era rimasto uno", () => {
    expect(catalogPatchFromRow(row({ materialCost: 2 }))).toMatchObject({ patch: { material_cost: null, included_material: null } });
  });

  it("materiale senza prezzo d'acquisto: non si aggiorna", () => {
    expect(catalogPatchFromRow(row({ kind: "material", materialCost: null }))).toEqual({ error: "Per aggiornare il listino serve il prezzo d'acquisto." });
  });

  it("materiale e spesa tengono il costo", () => {
    expect(catalogPatchFromRow(row({ kind: "material", unitPrice: null, materialCost: 10 }))).toMatchObject({ patch: { price: null, material_cost: 10 } });
    expect(catalogPatchFromRow(row({ kind: "expense", materialCost: 30 }))).toMatchObject({ patch: { material_cost: 30, material_included: false } });
  });
});
