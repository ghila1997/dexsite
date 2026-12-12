import type { Database } from "@/lib/supabase/database.types";

type CatalogUpdate = Database["public"]["Tables"]["catalog_items"]["Update"];

/** I valori di una voce del sopralluogo, gia' validati dal pannello della voce. */
export type RowValues = {
  unit: string | null;
  /** Vendita per unita'. */
  unitPrice: number | null;
  /** Acquisto per unita', come nel listino. */
  materialCost: number | null;
};

/**
 * "Aggiorna anche nel listino": cosa scrivere sulla voce di listino collegata. Il nome non cambia (il titolo della voce
 * spesso e' specifico del lavoro); i sinonimi restano. Le altre voci gia' collegate non cambiano: hanno i valori copiati.
 */
export function catalogPatchFromRow(row: RowValues): { patch: CatalogUpdate } {
  return { patch: { unit: row.unit, price: row.unitPrice, material_cost: row.materialCost } };
}
