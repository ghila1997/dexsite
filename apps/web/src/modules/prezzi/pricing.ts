import { normalizeUnit } from "@/modules/listino/units";

/**
 * Prezzo effettivo di una riga (decisioni 2026-12-06).
 * Ordine: prezzo scritto (fisso) -> tariffa a ora o a giornata secondo l'unita' della riga (senza costo d'acquisto)
 * -> acquisto x (1 + ricarico) -> senza prezzo. Il prezzo calcolato conta solo il materiale.
 */

export type LaborUnit = "hour" | "day";
export type Rounding = "cent" | "ten_cents" | "euro";

export const ROUNDINGS: readonly Rounding[] = ["cent", "ten_cents", "euro"];

/** Ore di una giornata, usate solo per il costo (margine) delle righe a giornate. */
export const HOURS_PER_DAY = 8;

export type PricingContext = {
  /** Ricarico materiali in %; null = 0 (materiale al costo). */
  markup: number | null;
  /** Tariffe al cliente; null = non impostata. Indipendenti: il lavoretto a ore di solito costa di piu' all'ora. */
  hourlyRate: number | null;
  dailyRate: number | null;
  rounding: Rounding;
};

/** written = scritto; rate = tariffa; markup = acquisto + ricarico; cost = spesa al costo, senza ricarico. */
export type PriceSource = "written" | "rate" | "markup" | "cost";

export type PricedInput = {
  unit: string | null;
  unitPrice: number | null;
  materialCost: number | null;
  /** Tipo di voce: una spesa passa al cliente al costo, senza ricarico. */
  kind?: "work" | "material" | "labor" | "expense";
};

/** Per i testi: "mancano le ore", "mancano le giornate". */
export const LABOR_UNIT_LABEL: Record<LaborUnit, string> = { hour: "ore", day: "giornate" };
/** Per i testi: "35 €/ora", "250 €/giorno". */
export const LABOR_UNIT_PER: Record<LaborUnit, string> = { hour: "ora", day: "giorno" };

/** "ore", "Ore ", "h" -> hour; "giornate", "gg" -> day; altro -> null. Le varianti scritte stanno in `normalizeUnit`. */
export function laborUnitOf(unit: string | null | undefined): LaborUnit | null {
  const u = normalizeUnit(unit);
  if (u === "ore") return "hour";
  if (u === "giornate") return "day";
  return null;
}

/** Riga di manodopera: a ore o a giornate e senza costo d'acquisto. */
export function laborKind(row: PricedInput): LaborUnit | null {
  return row.materialCost === null ? laborUnitOf(row.unit) : null;
}

export function rateFor(kind: LaborUnit, ctx: Pick<PricingContext, "hourlyRate" | "dailyRate">): number | null {
  return kind === "hour" ? ctx.hourlyRate : ctx.dailyRate;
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

/** Importi in euro: due decimali. */
export function round2(n: number): number {
  return applyRounding(n, "cent");
}

export function effectivePrice(row: PricedInput, ctx: PricingContext): { price: number | null; source: PriceSource | null } {
  if (row.unitPrice !== null) return { price: row.unitPrice, source: "written" };
  const kind = laborKind(row);
  if (kind) {
    const rate = rateFor(kind, ctx);
    return rate !== null ? { price: rate, source: "rate" } : { price: null, source: null };
  }
  if (row.materialCost !== null && row.kind === "expense") return { price: row.materialCost, source: "cost" };
  // In una lavorazione il costo e' il materiale dentro: serve al margine, non fa il prezzo al cliente.
  if (row.kind === "work") return { price: null, source: null };
  if (row.materialCost !== null) {
    const markup = ctx.markup ?? 0;
    return { price: applyRounding(row.materialCost * (1 + markup / 100), ctx.rounding), source: "markup" };
  }
  return { price: null, source: null };
}
