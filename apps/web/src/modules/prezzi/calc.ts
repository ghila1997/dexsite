import { HOURS_PER_DAY, effectivePrice, laborKind, type LaborUnit, type PriceSource, type PricingContext } from "./pricing";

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
  /** Quantita' usata nei conti: senza quantita' vale 1 (voce a corpo), tranne la manodopera (null). */
  qty: number | null;
  /** Prezzo unitario effettivo (scritto o calcolato). */
  price: number | null;
  source: PriceSource | null;
  revenue: number | null;
  materials: number | null;
  labor: number | null;
  /** Riga di manodopera (a ore o a giornate, senza acquisto). */
  laborKind: LaborUnit | null;
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Conti di una riga. `hourlyCost` e' quanto costa un'ora all'artigiano: serve solo al margine
 * (una giornata costa HOURS_PER_DAY ore). Una riga di manodopera senza quantita' resta fuori dal totale.
 */
export function rowFigures(row: PricedRow, ctx: PricingContext, hourlyCost: number | null): RowFigures {
  const kind = laborKind(row);
  const { price, source } = effectivePrice(row, ctx);
  const qty = row.quantity ?? (kind ? null : 1);
  let labor: number | null = null;
  if (qty !== null && hourlyCost !== null) {
    if (kind) labor = round2(qty * hourlyCost * (kind === "day" ? HOURS_PER_DAY : 1));
    else if (row.laborHours !== null) labor = round2(qty * row.laborHours * hourlyCost);
  }
  return {
    qty,
    price,
    source,
    revenue: price !== null && qty !== null ? round2(qty * price) : null,
    materials: row.materialCost !== null && qty !== null ? round2(qty * row.materialCost) : null,
    labor,
    laborKind: kind,
  };
}

export type Summary = {
  revenue: number;
  materials: number;
  labor: number;
  cost: number;
  margin: number;
  marginPct: number | null;
  /** Voci di preventivo ancora senza prezzo (esclusa la manodopera senza tariffa, segnalata a parte). */
  unpriced: number;
  /** Manodopera senza ore o giornate: fuori dal totale. */
  missingQuantity: { id: string; title: string }[];
  /** Manodopera a ore (o a giornate) senza la tariffa di quell'unita'. */
  missingRate: { id: string; title: string; kind: LaborUnit }[];
  /** C'e' manodopera ma manca il suo costo: il margine non sarebbe vero, quindi non si mostra. */
  laborWithoutCost: boolean;
};

/** Totali delle voci di preventivo non escluse. Visibili solo all'artigiano. */
export function summarize(rows: PricedRow[], ctx: PricingContext, hourlyCost: number | null): Summary {
  let revenue = 0;
  let materials = 0;
  let labor = 0;
  let unpriced = 0;
  let laborWithoutCost = false;
  const missingQuantity: Summary["missingQuantity"] = [];
  const missingRate: Summary["missingRate"] = [];
  for (const row of rows) {
    if (row.zone !== "items" || row.excluded) continue;
    const f = rowFigures(row, ctx, hourlyCost);
    if (f.qty === null) missingQuantity.push({ id: row.id, title: row.title });
    else if (f.revenue !== null) revenue += f.revenue;
    else if (f.laborKind) missingRate.push({ id: row.id, title: row.title, kind: f.laborKind });
    else unpriced++;
    if (f.materials !== null) materials += f.materials;
    if (f.labor !== null) labor += f.labor;
    if ((f.laborKind || row.laborHours !== null) && hourlyCost === null) laborWithoutCost = true;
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
    missingRate,
    laborWithoutCost,
  };
}
