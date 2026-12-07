import type { Database } from "@/lib/supabase/database.types";
import { holdsMaterial, type ItemKind } from "./kind";

type CatalogUpdate = Database["public"]["Tables"]["catalog_items"]["Update"];

/** I valori di una riga del sopralluogo, gia' validati dal pannello della riga. */
export type RowValues = {
  kind: ItemKind;
  unit: string | null;
  unitPrice: number | null;
  /** Per unita', come nel listino. */
  materialCost: number | null;
  materialIncluded: boolean;
  includedMaterial: string | null;
};

/**
 * "Aggiorna anche nel listino": cosa scrivere sulla voce di listino collegata. Il nome non cambia (il titolo della riga
 * spesso e' specifico del lavoro); i sinonimi restano. Le altre righe gia' collegate non cambiano: hanno i valori copiati.
 */
export function catalogPatchFromRow(row: RowValues): { patch: CatalogUpdate } | { error: string } {
  if (row.kind === "material" && row.materialCost === null) return { error: "Per aggiornare il listino serve il prezzo d'acquisto." };
  const withMaterial = holdsMaterial(row.kind) && row.materialIncluded;
  return {
    patch: {
      kind: row.kind,
      unit: row.unit,
      price: row.unitPrice,
      material_cost: holdsMaterial(row.kind) && !withMaterial ? null : row.materialCost,
      material_included: withMaterial,
      included_material: withMaterial ? row.includedMaterial : null,
    },
  };
}
