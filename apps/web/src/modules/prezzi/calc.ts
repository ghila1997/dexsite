import { effectivePrice, isLaborUnit, type PriceSource, type PricingContext } from "./pricing";

export type PricedRow = {
  id: string;
  title: string;
  zone: string;
  excluded: boolean;
  quantity: number | null;
  unit: string | null;
  unitPrice: number | null;
  materialCost: number | null;
  laborHours: number | null;
};

export type RowFigures = {
  /** Quantita' usata nei conti: senza quantita' vale 1 (voce a corpo), tranne le voci di manodopera (null). */
  qty: number | null;
  /** Prezzo unitario effettivo (scritto o calcolato). */
  price: number | null;
  source: PriceSource | null;
  revenue: number | null;
  materials: number | null;
  labor: number | null;
  /** Voce nell'unita' della manodopera (ore o giornate). */
  isLabor: boolean;
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Conti di una riga. `laborCost` e' il costo per unita' di manodopera (ora o giornata): serve solo al margine.
 * Una voce di manodopera senza quantita' resta fuori dal totale (le ore o giornate le decide l'artigiano).
 * Le "ore per unita'" delle voci vecchie contano nel costo solo se la manodopera e' a ore.
 */
export function rowFigures(row: PricedRow, ctx: PricingContext, laborCost: number | null): RowFigures {
  const isLabor = isLaborUnit(row.unit, ctx.laborUnit);
  const { price, source } = effectivePrice(row, ctx);
  const qty = row.quantity ?? (isLabor ? null : 1);
  let labor: number | null = null;
  if (qty !== null && laborCost !== null) {
    if (isLabor && row.materialCost === null) labor = round2(qty * laborCost);
    else if (row.laborHours !== null && ctx.laborUnit === "hour") labor = round2(qty * row.laborHours * laborCost);
  }
  return {
    qty,
    price,
    source,
    revenue: price !== null && qty !== null ? round2(qty * price) : null,
    materials: row.materialCost !== null && qty !== null ? round2(qty * row.materialCost) : null,
    labor,
    isLabor,
  };
}

export type Summary = {
  revenue: number;
  materials: number;
  labor: number;
  cost: number;
  margin: number;
  marginPct: number | null;
  /** Voci di preventivo ancora senza prezzo. */
  unpriced: number;
  /** Voci di manodopera senza ore o giornate: fuori dal totale. */
  missingQuantity: { id: string; title: string }[];
  /** C'e' manodopera ma manca il suo costo: il margine non sarebbe vero, quindi non si mostra. */
  laborWithoutCost: boolean;
};

/** Totali delle voci di preventivo non escluse. Visibili solo all'artigiano. */
export function summarize(rows: PricedRow[], ctx: PricingContext, laborCost: number | null): Summary {
  let revenue = 0;
  let materials = 0;
  let labor = 0;
  let unpriced = 0;
  let laborWithoutCost = false;
  const missingQuantity: { id: string; title: string }[] = [];
  for (const row of rows) {
    if (row.zone !== "items" || row.excluded) continue;
    const f = rowFigures(row, ctx, laborCost);
    if (f.qty === null) missingQuantity.push({ id: row.id, title: row.title });
    else if (f.revenue === null) unpriced++;
    else revenue += f.revenue;
    if (f.materials !== null) materials += f.materials;
    if (f.labor !== null) labor += f.labor;
    const hasLabor = (f.isLabor && row.materialCost === null) || (row.laborHours !== null && ctx.laborUnit === "hour");
    if (hasLabor && laborCost === null) laborWithoutCost = true;
  }
  revenue = round2(revenue);
  materials = round2(materials);
  labor = round2(labor);
  const cost = round2(materials + labor);
  const margin = round2(revenue - cost);
  return {
    revenue,
    materials,
    labor,
    cost,
    margin,
    marginPct: revenue > 0 ? margin / revenue : null,
    unpriced,
    missingQuantity,
    laborWithoutCost,
  };
}
