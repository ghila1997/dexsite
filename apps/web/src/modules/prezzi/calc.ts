import { laborAmount, laborBucket, type LaborFields } from "./labor";
import { HOURS_PER_DAY, effectivePrice, laborKind, needsPurchaseCost, round2, type LaborUnit, type PriceSource, type PricingContext } from "./pricing";

export type PricedRow = LaborFields & {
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
  /** Importo del tempo della voce dentro il suo prezzo ("Fornitura e posa"); null altrimenti o senza tariffa. */
  laborInRow: number | null;
  /** "Fornitura e posa" con il tempo ma senza la tariffa della sua unita': il prezzo della riga non e' completo. */
  laborRateMissing: boolean;
};

/** Conti di una riga. Una riga di manodopera senza quantita' resta fuori dal totale. */
export function rowFigures(row: PricedRow, ctx: PricingContext): RowFigures {
  const kind = laborKind(row);
  const { price, source } = effectivePrice(row, ctx);
  const qty = row.quantity ?? (kind ? null : 1);
  const own = price !== null && qty !== null ? round2(qty * price) : null;
  if (laborBucket(row) !== "row") return { qty, price, source, revenue: own, laborKind: kind, laborInRow: null, laborRateMissing: false };
  // "Fornitura e posa": il prezzo della riga e' il suo (materiale) piu' il suo tempo alla tariffa. Una lavorazione
  // senza prezzo proprio vale solo il tempo; un materiale senza prezzo resta senza prezzo (manca l'acquisto).
  const labor = laborAmount(row, ctx);
  const base = own ?? (row.kind === "work" ? 0 : null);
  return {
    qty,
    price,
    source,
    revenue: base !== null && labor !== null ? round2(base + labor) : null,
    laborKind: kind,
    laborInRow: labor,
    laborRateMissing: labor === null,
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
/**
 * `laborHours`: le ore della manodopera calcolata (voci con il tempo e manodopera generale, `laborHoursForCost`),
 * in aggiunta alle righe di manodopera a tempo di prima; null = non si sanno (il margine resta da completare).
 */
export function costsOf(rows: PricedRow[], hourlyCost: number | null, laborHours: number | null = 0): Costs {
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
  if (laborHours === null) laborWithoutCost = true;
  else if (laborHours > 0) {
    if (hourlyCost === null) laborWithoutCost = true;
    else labor += laborHours * hourlyCost;
  }
  materials = round2(materials);
  labor = round2(labor);
  expenses = round2(expenses);
  return { materials, labor, expenses, cost: round2(materials + labor + expenses), laborWithoutCost, missingCost };
}
