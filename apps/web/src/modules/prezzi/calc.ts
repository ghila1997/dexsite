import { HOURS_PER_DAY, effectivePrice, laborKind, round2, type LaborUnit, type PriceSource, type PricingContext } from "./pricing";

export type PricedRow = {
  quantity: number | null;
  unit: string | null;
  unitPrice: number | null;
  materialCost: number | null;
};

export type RowFigures = {
  /** Quantita' usata nei conti: senza quantita' vale 1 (voce a corpo), tranne la manodopera (null). */
  qty: number | null;
  /** Prezzo unitario effettivo (scritto o calcolato). */
  price: number | null;
  source: PriceSource | null;
  revenue: number | null;
  /** Riga di manodopera (a ore o a giornate, senza acquisto). */
  laborKind: LaborUnit | null;
};

/** Conti di una riga. Una riga di manodopera senza quantita' resta fuori dal totale. */
export function rowFigures(row: PricedRow, ctx: PricingContext): RowFigures {
  const kind = laborKind(row);
  const { price, source } = effectivePrice(row, ctx);
  const qty = row.quantity ?? (kind ? null : 1);
  return {
    qty,
    price,
    source,
    revenue: price !== null && qty !== null ? round2(qty * price) : null,
    laborKind: kind,
  };
}

export type Costs = {
  materials: number;
  labor: number;
  cost: number;
  /** C'e' manodopera ma manca il suo costo: il margine non sarebbe vero, quindi non si mostra. */
  laborWithoutCost: boolean;
};

/**
 * Costi delle righe date (gia' filtrate: quelle che entrano nel preventivo). `hourlyCost` e' quanto costa
 * un'ora all'artigiano (una giornata costa HOURS_PER_DAY ore): serve solo al margine, il cliente non lo vede.
 */
export function costsOf(rows: PricedRow[], hourlyCost: number | null): Costs {
  let materials = 0;
  let labor = 0;
  let laborWithoutCost = false;
  for (const row of rows) {
    const kind = laborKind(row);
    const qty = row.quantity ?? (kind ? null : 1);
    if (qty === null) continue;
    if (row.materialCost !== null) materials += qty * row.materialCost;
    if (kind) {
      if (hourlyCost === null) laborWithoutCost = true;
      else labor += qty * hourlyCost * (kind === "day" ? HOURS_PER_DAY : 1);
    }
  }
  materials = round2(materials);
  labor = round2(labor);
  return { materials, labor, cost: round2(materials + labor), laborWithoutCost };
}
