import { normalizeUnit } from "@/modules/listino/units";

/**
 * Prezzo di una voce (decisione 2026-12-12, voce unica).
 * Ordine: prezzo finale scritto (tutto compreso) -> vendita scritta -> acquisto x (1 + ricarico) -> senza prezzo.
 * Il tempo di lavoro si aggiunge a parte (prezzi/labor.ts, calc.ts).
 */

export type LaborUnit = "hour" | "day";
export type Rounding = "cent" | "ten_cents" | "euro";

export const ROUNDINGS: readonly Rounding[] = ["cent", "ten_cents", "euro"];

/** Ore di una giornata di lavoro. */
export const HOURS_PER_DAY = 8;

export type PricingContext = {
  /** Ricarico materiali in %; null = 0 (materiale al costo). */
  markup: number | null;
  /** Tariffa a ora al cliente; null = non impostata. Una giornata vale HOURS_PER_DAY ore. */
  hourlyRate: number | null;
  rounding: Rounding;
};

/** final = prezzo finale scritto; written = vendita scritta; markup = acquisto + ricarico. */
export type PriceSource = "final" | "written" | "markup";

export type PricedInput = {
  unit: string | null;
  /** Vendita per unita' scritta a mano. */
  unitPrice: number | null;
  /** Acquisto per unita'. */
  materialCost: number | null;
  /** Prezzo finale per unita' scritto a mano, tutto compreso: vince su tutto. */
  finalPrice?: number | null;
};

/** "ore", "Ore ", "h" -> hour; "giornate", "gg" -> day; altro -> null. Le varianti scritte stanno in `normalizeUnit`. */
export function laborUnitOf(unit: string | null | undefined): LaborUnit | null {
  const u = normalizeUnit(unit);
  if (u === "ore") return "hour";
  if (u === "giornate") return "day";
  return null;
}

/** Prezzo al cliente sotto l'acquisto (per unita'): si andrebbe in perdita. */
export function isBelowCost(row: PricedInput, price: number | null): boolean {
  if (price === null || row.materialCost === null) return false;
  return price < row.materialCost - 0.000001;
}

export function toRounding(v: unknown): Rounding {
  return v === "ten_cents" || v === "euro" ? v : "cent";
}

const STEP: Record<Rounding, number> = { cent: 100, ten_cents: 10, euro: 1 };

/**
 * Arrotonda al valore piu' vicino. `toPrecision(12)` toglie l'errore della virgola mobile prima di arrotondare
 * (1.005 * 100 = 100.49999... diventa 100.5), a qualunque grandezza del prezzo.
 */
export function applyRounding(n: number, rounding: Rounding): number {
  const k = STEP[rounding];
  return Math.round(Number((n * k).toPrecision(12))) / k;
}

/** Arrotonda per eccesso al passo scelto. */
export function roundUp(n: number, rounding: Rounding): number {
  const k = STEP[rounding];
  return Math.ceil(Number((n * k).toPrecision(12))) / k;
}

/** Importi in euro: due decimali. */
export function round2(n: number): number {
  return applyRounding(n, "cent");
}

export function effectivePrice(row: PricedInput, ctx: PricingContext): { price: number | null; source: PriceSource | null } {
  if (row.finalPrice !== null && row.finalPrice !== undefined) return { price: row.finalPrice, source: "final" };
  if (row.unitPrice !== null) return { price: row.unitPrice, source: "written" };
  if (row.materialCost !== null) {
    const markup = ctx.markup ?? 0;
    const price = applyRounding(row.materialCost * (1 + markup / 100), ctx.rounding);
    // L'arrotondamento non porta mai sotto l'acquisto: 2,40 al costo con "all'euro" fa 3, non 2.
    return { price: price < row.materialCost ? roundUp(row.materialCost, ctx.rounding) : price, source: "markup" };
  }
  return { price: null, source: null };
}
