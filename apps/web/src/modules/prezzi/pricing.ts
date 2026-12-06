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

export type PriceSource = "written" | "rate" | "markup";

export type PricedInput = { unit: string | null; unitPrice: number | null; materialCost: number | null };

const UNIT_WORDS: Record<LaborUnit, readonly string[]> = {
  hour: ["h", "ora", "ore"],
  day: ["gg", "giorno", "giorni", "giornata", "giornate"],
};

/** Unita' con cui nasce la voce Manodopera. */
export const LABOR_UNIT_LABEL: Record<LaborUnit, string> = { hour: "ore", day: "giornate" };
/** Per i testi: "35 €/ora", "250 €/giorno". */
export const LABOR_UNIT_PER: Record<LaborUnit, string> = { hour: "ora", day: "giorno" };

/** "ore", "Ore ", "h" -> hour; "giornate", "gg" -> day; altro -> null. */
export function laborUnitOf(unit: string | null | undefined): LaborUnit | null {
  if (!unit) return null;
  const u = unit.trim().toLowerCase();
  if (UNIT_WORDS.hour.includes(u)) return "hour";
  if (UNIT_WORDS.day.includes(u)) return "day";
  return null;
}

/** Riga di manodopera: a ore o a giornate e senza costo d'acquisto. */
export function laborKind(row: PricedInput): LaborUnit | null {
  return row.materialCost === null ? laborUnitOf(row.unit) : null;
}

export function rateFor(kind: LaborUnit, ctx: Pick<PricingContext, "hourlyRate" | "dailyRate">): number | null {
  return kind === "hour" ? ctx.hourlyRate : ctx.dailyRate;
}

/** Unita' della Manodopera di partenza: giornate se c'e' la tariffa a giornata, altrimenti ore. */
export function startingLaborUnit(rates: { hourlyRate: number | null; dailyRate: number | null }): LaborUnit {
  return rates.dailyRate !== null ? "day" : "hour";
}

export function toRounding(v: unknown): Rounding {
  return v === "ten_cents" || v === "euro" ? v : "cent";
}

const STEP: Record<Rounding, number> = { cent: 100, ten_cents: 10, euro: 1 };

/** Arrotonda al valore piu' vicino; l'EPSILON evita 1.005 -> 1.00 per la virgola mobile. */
export function applyRounding(n: number, rounding: Rounding): number {
  const k = STEP[rounding];
  return Math.round((n + Number.EPSILON) * k) / k;
}

export function effectivePrice(row: PricedInput, ctx: PricingContext): { price: number | null; source: PriceSource | null } {
  if (row.unitPrice !== null) return { price: row.unitPrice, source: "written" };
  const kind = laborKind(row);
  if (kind) {
    const rate = rateFor(kind, ctx);
    return rate !== null ? { price: rate, source: "rate" } : { price: null, source: null };
  }
  if (row.materialCost !== null) {
    const markup = ctx.markup ?? 0;
    return { price: applyRounding(row.materialCost * (1 + markup / 100), ctx.rounding), source: "markup" };
  }
  return { price: null, source: null };
}
