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
  /** Manodopera con il materiale compreso: il suo costo d'acquisto e' obbligatorio. */
  materialIncluded?: boolean;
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

/**
 * Riga di manodopera a tempo: a ore o a giornate. Con il tipo conta il tipo (anche con il materiale dentro resta a
 * tariffa); senza tipo (righe vecchie) vale la regola di prima: a ore o a giornate e senza costo d'acquisto.
 */
export function laborKind(row: PricedInput): LaborUnit | null {
  if (row.kind === "material" || row.kind === "expense") return null;
  if (row.kind === "work" || row.kind === "labor") return laborUnitOf(row.unit);
  return row.materialCost === null ? laborUnitOf(row.unit) : null;
}

/** Manodopera (a misura o a tempo). */
function isLabour(row: PricedInput): boolean {
  return row.kind === "work" || row.kind === "labor";
}

/**
 * Manca il costo d'acquisto di un materiale: della riga Materiale, o del materiale dentro una manodopera
 * ("Con materiale"). Senza, il preventivo non si invia: il prezzo d'acquisto e' il minimo per non andare in perdita.
 */
export function needsPurchaseCost(row: PricedInput): boolean {
  return row.materialCost === null && (row.kind === "material" || (isLabour(row) && row.materialIncluded === true));
}

/** Prezzo al cliente sotto il costo del materiale (per unita'): si andrebbe in perdita. Le spese no: passano al costo. */
export function isBelowCost(row: PricedInput, price: number | null): boolean {
  if (price === null || row.materialCost === null) return false;
  if (row.kind !== "material" && !isLabour(row)) return false;
  return price < row.materialCost - 0.000001;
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
    const price = applyRounding(row.materialCost * (1 + markup / 100), ctx.rounding);
    // L'arrotondamento non porta mai sotto l'acquisto: 2,40 al costo con "all'euro" fa 3, non 2.
    return { price: price < row.materialCost ? roundUp(row.materialCost, ctx.rounding) : price, source: "markup" };
  }
  return { price: null, source: null };
}
