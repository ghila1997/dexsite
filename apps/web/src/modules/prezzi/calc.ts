import { laborAmount, laborBucket, type LaborFields } from "./labor";
import { effectivePrice, round2, type PriceSource, type PricingContext } from "./pricing";

export type PricedRow = LaborFields & {
  quantity: number | null;
  unit: string | null;
  unitPrice: number | null;
  materialCost: number | null;
  /** Prezzo finale per unita' scritto a mano, tutto compreso. */
  finalPrice?: number | null;
  /** Solo per dire quali voci non hanno un costo. */
  title?: string;
};

export type RowFigures = {
  /** Quantita' usata nei conti: senza quantita' vale 1 (voce a corpo). */
  qty: number;
  /** Prezzo unitario effettivo (finale, vendita scritta o acquisto + ricarico). */
  price: number | null;
  source: PriceSource | null;
  revenue: number | null;
  /** Importo del tempo della voce dentro il suo prezzo (manodopera "Inclusa"); null altrimenti o senza tariffa. */
  laborInRow: number | null;
  /** Manodopera inclusa con il tempo ma senza tariffa: il prezzo della voce non e' completo. */
  laborRateMissing: boolean;
};

/**
 * Conti di una voce. Con il prezzo finale scritto vale quantita' x prezzo finale; altrimenti il suo prezzo
 * (vendita o acquisto + ricarico) piu', con la manodopera inclusa, il suo tempo alla tariffa. Senza prezzo proprio,
 * con la manodopera inclusa vale il solo tempo.
 */
export function rowFigures(row: PricedRow, ctx: PricingContext): RowFigures {
  const { price, source } = effectivePrice(row, ctx);
  const qty = row.quantity ?? 1;
  const own = price !== null ? round2(qty * price) : null;
  if (laborBucket(row) !== "row") return { qty, price, source, revenue: own, laborInRow: null, laborRateMissing: false };
  const labor = laborAmount(row, ctx);
  return {
    qty,
    price,
    source,
    revenue: labor !== null ? round2((own ?? 0) + labor) : null,
    laborInRow: labor,
    laborRateMissing: labor === null,
  };
}

export type Costs = {
  /** Acquisti delle voci. */
  materials: number;
  labor: number;
  cost: number;
  /** C'e' manodopera ma manca il suo costo: il margine non sarebbe vero, quindi non si mostra. */
  laborWithoutCost: boolean;
  /** Voci con la vendita scritta e senza acquisto: si rivende qualcosa di cui non si sa il costo. */
  missingCost: string[];
};

/**
 * Costi delle righe date (gia' filtrate: quelle che entrano nel preventivo). `hourlyCost` e' quanto costa
 * un'ora all'artigiano: serve solo al margine, il cliente non lo vede. `laborHours`: le ore della manodopera
 * (voci con il tempo e manodopera generale, `laborHoursForCost`); null = non si sanno (margine da completare).
 */
export function costsOf(rows: PricedRow[], hourlyCost: number | null, laborHours: number | null = 0): Costs {
  let materials = 0;
  let labor = 0;
  let laborWithoutCost = false;
  const missingCost: string[] = [];
  for (const row of rows) {
    const qty = row.quantity ?? 1;
    if (row.materialCost !== null) materials += qty * row.materialCost;
    else if (row.unitPrice !== null && row.unitPrice > 0 && (row.finalPrice === null || row.finalPrice === undefined)) missingCost.push(row.title ?? "");
  }
  if (laborHours === null) laborWithoutCost = true;
  else if (laborHours > 0) {
    if (hourlyCost === null) laborWithoutCost = true;
    else labor += laborHours * hourlyCost;
  }
  materials = round2(materials);
  labor = round2(labor);
  return { materials, labor, cost: round2(materials + labor), laborWithoutCost, missingCost };
}
