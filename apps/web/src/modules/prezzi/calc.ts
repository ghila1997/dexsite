import { HOURS_PER_DAY, effectivePrice, laborKind, needsPurchaseCost, round2, type LaborUnit, type PriceSource, type PricingContext } from "./pricing";

export type PricedRow = {
  quantity: number | null;
  unit: string | null;
  unitPrice: number | null;
  materialCost: number | null;
  kind?: "work" | "material" | "labor" | "expense";
  materialIncluded?: boolean;
  /** Solo per dire quali voci non hanno un costo. */
  title?: string;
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
  /** Materiali: le voci di materiale e il materiale dentro le lavorazioni. */
  materials: number;
  labor: number;
  /** Spese (smaltimento, noleggio...): costano quanto si fanno pagare, salvo un costo scritto. */
  expenses: number;
  cost: number;
  /** C'e' manodopera ma manca il suo costo: il margine non sarebbe vero, quindi non si mostra. */
  laborWithoutCost: boolean;
  /**
   * Voci senza il costo d'acquisto che serve: materiali e manodopera "Con materiale". La manodopera senza materiale
   * non ne ha bisogno (il prezzo e' il lavoro). Righe senza tipo: quelle con un prezzo e nessun costo.
   */
  missingCost: string[];
};

/**
 * Costi delle righe date (gia' filtrate: quelle che entrano nel preventivo). `hourlyCost` e' quanto costa
 * un'ora all'artigiano (una giornata costa HOURS_PER_DAY ore): serve solo al margine, il cliente non lo vede.
 */
export function costsOf(rows: PricedRow[], hourlyCost: number | null): Costs {
  let materials = 0;
  let labor = 0;
  let expenses = 0;
  let laborWithoutCost = false;
  const missingCost: string[] = [];
  for (const row of rows) {
    const kind = laborKind(row);
    const qty = row.quantity ?? (kind ? null : 1);
    if (qty === null) continue;
    if (row.kind === "expense") {
      expenses += qty * (row.materialCost ?? row.unitPrice ?? 0);
      continue;
    }
    if (kind) {
      if (hourlyCost === null) laborWithoutCost = true;
      else labor += qty * hourlyCost * (kind === "day" ? HOURS_PER_DAY : 1);
    }
    if (row.materialCost !== null) materials += qty * row.materialCost;
    else if (row.kind === undefined ? !kind && row.unitPrice !== null && row.unitPrice > 0 : needsPurchaseCost(row)) {
      missingCost.push(row.title ?? "");
    }
  }
  materials = round2(materials);
  labor = round2(labor);
  expenses = round2(expenses);
  return { materials, labor, expenses, cost: round2(materials + labor + expenses), laborWithoutCost, missingCost };
}
