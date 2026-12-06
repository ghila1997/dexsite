/**
 * Prezzo effettivo di una riga (decisioni 2026-12-06).
 * Ordine: prezzo scritto (fisso) -> tariffa per le voci nell'unita' della manodopera senza costo d'acquisto
 * -> acquisto x (1 + ricarico) -> senza prezzo. Il prezzo calcolato conta solo il materiale.
 */

export type LaborUnit = "hour" | "day";
export type Rounding = "cent" | "ten_cents" | "euro";

export const LABOR_UNITS: readonly LaborUnit[] = ["hour", "day"];
export const ROUNDINGS: readonly Rounding[] = ["cent", "ten_cents", "euro"];

export type PricingContext = {
  /** Ricarico materiali in %; null = 0 (materiale al costo). */
  markup: number | null;
  /** Tariffa al cliente per unita' di manodopera; null = non impostata. */
  rate: number | null;
  laborUnit: LaborUnit;
  rounding: Rounding;
};

export type PriceSource = "written" | "rate" | "markup";

export type PricedInput = { unit: string | null; unitPrice: number | null; materialCost: number | null };

const UNIT_WORDS: Record<LaborUnit, readonly string[]> = {
  hour: ["h", "ora", "ore"],
  day: ["gg", "giorno", "giorni", "giornata", "giornate"],
};

/** Unita' nominale della manodopera, come nasce la voce Manodopera. */
export const LABOR_UNIT_LABEL: Record<LaborUnit, string> = { hour: "ore", day: "giornate" };
/** Per i testi: "35 €/ora", "250 €/giorno". */
export const LABOR_UNIT_PER: Record<LaborUnit, string> = { hour: "ora", day: "giorno" };

export function isLaborUnit(unit: string | null | undefined, laborUnit: LaborUnit): boolean {
  if (!unit) return false;
  return UNIT_WORDS[laborUnit].includes(unit.trim().toLowerCase());
}

export function otherLaborUnit(u: LaborUnit): LaborUnit {
  return u === "hour" ? "day" : "hour";
}

/** Voce di manodopera detta nell'altra unita' (es. "4 ore" in un lavoro a giornate): la tariffa non vale. */
export function isOtherUnitLabor(row: PricedInput, laborUnit: LaborUnit): boolean {
  return row.unitPrice === null && row.materialCost === null && isLaborUnit(row.unit, otherLaborUnit(laborUnit));
}

export function toLaborUnit(v: unknown): LaborUnit {
  return v === "day" ? "day" : "hour";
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
  if (row.materialCost === null && isLaborUnit(row.unit, ctx.laborUnit)) {
    return ctx.rate !== null ? { price: ctx.rate, source: "rate" } : { price: null, source: null };
  }
  if (row.materialCost !== null) {
    const markup = ctx.markup ?? 0;
    return { price: applyRounding(row.materialCost * (1 + markup / 100), ctx.rounding), source: "markup" };
  }
  return { price: null, source: null };
}
