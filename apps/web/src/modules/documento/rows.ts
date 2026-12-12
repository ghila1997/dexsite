import type { Database } from "@/lib/supabase/database.types";
import { inferKind, toKind } from "@/modules/listino/kind";
import type { CatalogEntry } from "@/modules/listino/types";
import type { LaborTotal } from "@/modules/prezzi/labor";
import type { DocItem, Visibility, Zone } from "./types";

/** Dalle righe del database agli oggetti dell'app. Senza provider ne' segreti: girano anche sul telefono. */

type Row = Database["public"]["Tables"]["inspection_items"]["Row"];
type CatalogRow = Database["public"]["Tables"]["catalog_items"]["Row"];

export function rowToDocItem(r: Row): DocItem {
  return {
    id: r.id,
    zone: r.zone as Zone,
    title: r.title,
    spokenTitle: r.spoken_title,
    kind: toKind(r.kind) ?? inferKind({ unit: r.unit, unitPrice: r.unit_price, materialCost: r.material_cost }),
    detail: r.detail,
    includedMaterial: r.included_material,
    materialIncluded: r.material_included,
    room: r.room,
    quantity: r.quantity,
    unit: r.unit,
    visibility: r.visibility as Visibility,
    excluded: r.excluded,
    touched: r.touched,
    done: r.done,
    blocksPrice: r.blocks_price,
    linkedItemId: r.linked_item_id,
    sortOrder: r.sort_order,
    catalogItemId: r.catalog_item_id,
    catalogGuessId: r.catalog_guess_id,
    unitPrice: r.unit_price,
    materialCost: r.material_cost,
    spokenPrice: r.spoken_price,
    dueDate: r.due_date,
    dueTime: r.due_time,
    laborQty: r.labor_qty,
    laborUnit: r.labor_unit,
    laborIncluded: r.labor_included,
  };
}

/** Le colonne della manodopera generale sul sopralluogo. */
export const LABOR_TOTAL_SELECT = "labor_total_qty, labor_total_unit, labor_total_price, labor_seen_hours, labor_seen_days";

type LaborColumns = {
  labor_total_qty: number | null;
  labor_total_unit: string | null;
  labor_total_price: number | null;
  labor_seen_hours: number | null;
  labor_seen_days: number | null;
};

/** La manodopera generale scritta sul sopralluogo (vuota = somma dei tempi delle voci). */
export function laborTotalOf(r: LaborColumns | null | undefined): LaborTotal {
  return {
    qty: r?.labor_total_qty ?? null,
    unit: r?.labor_total_unit ?? null,
    price: r?.labor_total_price ?? null,
    seenHours: r?.labor_seen_hours ?? null,
    seenDays: r?.labor_seen_days ?? null,
  };
}

export function rowToCatalogEntry(r: CatalogRow): CatalogEntry {
  return {
    id: r.id,
    name: r.name,
    kind: toKind(r.kind) ?? "work",
    unit: r.unit,
    price: r.price,
    materialCost: r.material_cost,
    includedMaterial: r.included_material,
    materialIncluded: r.material_included,
    synonyms: r.synonyms,
  };
}
