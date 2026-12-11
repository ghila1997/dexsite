import type { Database } from "@/lib/supabase/database.types";
import { inferKind, toKind } from "@/modules/listino/kind";
import type { CatalogEntry } from "@/modules/listino/types";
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
