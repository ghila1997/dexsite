import { HOURS_PER_DAY, laborKind, laborUnitOf, rateFor, round2, type LaborUnit, type PricedInput, type PricingContext } from "./pricing";

/**
 * Manodopera calcolata (decisione 2026-12-12).
 * Il tempo di lavoro sta sulle voci (`laborQty` + `laborUnit`, facoltativo). Dove va a finire:
 * - "general": nella riga "Manodopera" del preventivo, che l'app somma da sola;
 * - "row": dentro il prezzo della voce ("Fornitura e posa", `laborIncluded`);
 * - "priced": una manodopera a misura con il suo prezzo (9 €/m²) comprende gia' il lavoro: il tempo serve solo al margine;
 * - "none": tempo non detto, 0 (sola fornitura), oppure una riga di manodopera a tempo di prima (si paga da sola).
 * La manodopera generale scritta a mano (in ore, giornate o euro) vince sulla somma delle voci.
 */

export type LaborFields = {
  /** Tempo della voce: null = non detto, 0 = nessuna manodopera. */
  laborQty?: number | null;
  /** "ore" o "giornate". */
  laborUnit?: string | null;
  /** "Fornitura e posa": il tempo e' pagato nel prezzo della voce. */
  laborIncluded?: boolean;
};

export type LaborRow = PricedInput & LaborFields & { quantity?: number | null };

export type LaborBucket = "general" | "row" | "priced" | "none";

/** Unita' del tempo di una voce: ore se non detta. */
export function laborTimeUnit(row: LaborFields): LaborUnit {
  return laborUnitOf(row.laborUnit) ?? "hour";
}

/** Il tempo della voce, se ce n'e' uno maggiore di zero. */
function laborTime(row: LaborFields): number | null {
  return row.laborQty !== null && row.laborQty !== undefined && row.laborQty > 0 ? row.laborQty : null;
}

/** Una manodopera a misura con il suo prezzo scritto: il lavoro e' gia' nel prezzo. */
function pricedWork(row: LaborRow): boolean {
  return row.kind === "work" && row.unitPrice !== null;
}

/** Dove finisce il tempo di una voce. */
export function laborBucket(row: LaborRow): LaborBucket {
  if (laborKind(row) || row.kind === "expense") return "none";
  if (laborTime(row) === null) return "none";
  if (row.laborIncluded) return "row";
  if (pricedWork(row)) return "priced";
  return "general";
}

/**
 * Voce che si aspetta un tempo e non l'ha: un lavoro o un materiale senza tempo, non a misura con prezzo,
 * non spesa, non manodopera a tempo. 0 vuol dire "nessuna manodopera" ed e' una risposta.
 */
export function needsLaborTime(row: LaborRow): boolean {
  if (laborKind(row) || row.kind === "expense") return false;
  if (row.kind !== "work" && row.kind !== "material") return false;
  if (pricedWork(row) && !row.laborIncluded) return false;
  return row.laborQty === null || row.laborQty === undefined;
}

/** Importo del tempo di una voce con la tariffa della sua unita'; null se manca la tariffa o il tempo. */
export function laborAmount(row: LaborFields, ctx: Pick<PricingContext, "hourlyRate" | "dailyRate">): number | null {
  const qty = laborTime(row);
  if (qty === null) return null;
  const rate = rateFor(laborTimeUnit(row), ctx);
  return rate === null ? null : round2(qty * rate);
}

export type LaborSum = { hours: number; days: number };

/** Somma dei tempi che vanno nella manodopera generale, ore e giornate tenute separate (mai convertite). */
export function generalLaborSum(rows: LaborRow[]): LaborSum {
  let hours = 0;
  let days = 0;
  for (const r of rows) {
    if (laborBucket(r) !== "general") continue;
    const qty = laborTime(r)!;
    if (laborTimeUnit(r) === "hour") hours += qty;
    else days += qty;
  }
  return { hours: round2(hours), days: round2(days) };
}

/** La manodopera generale scritta a mano (o detta "per fare tutto"): in ore, in giornate o in euro. */
export type LaborTotal = {
  qty: number | null;
  unit: string | null;
  price: number | null;
  /** Ore e giornate delle voci quando il totale e' stato scritto. */
  seenHours: number | null;
  seenDays: number | null;
};

export const NO_LABOR_TOTAL: LaborTotal = { qty: null, unit: null, price: null, seenHours: null, seenDays: null };

/** Il totale e' scritto (in tempo o in euro): vince sulla somma delle voci. */
export function isManualTotal(t: LaborTotal | null | undefined): t is LaborTotal {
  return !!t && (t.price !== null || (t.qty !== null && laborUnitOf(t.unit) !== null));
}

/** Una riga "Manodopera" per il cliente. */
export type LaborLine = {
  /** Ore, giornate, o null quando e' scritto un prezzo. */
  qty: number | null;
  unit: "ore" | "giornate" | null;
  /** La tariffa (o il prezzo scritto, a corpo). */
  unitPrice: number | null;
  amount: number | null;
  laborUnit: LaborUnit | null;
};

function timeLine(qty: number, unit: LaborUnit, ctx: Pick<PricingContext, "hourlyRate" | "dailyRate">): LaborLine {
  const rate = rateFor(unit, ctx);
  return {
    qty: round2(qty),
    unit: unit === "hour" ? "ore" : "giornate",
    unitPrice: rate,
    amount: rate === null ? null : round2(qty * rate),
    laborUnit: unit,
  };
}

/**
 * Le righe "Manodopera": il totale scritto (una riga), altrimenti la somma delle voci, una riga per le ore e una
 * per le giornate (tariffe diverse, mai convertite). Nessuna riga se non c'e' tempo.
 */
export function laborLines(
  rows: LaborRow[],
  total: LaborTotal | null | undefined,
  ctx: Pick<PricingContext, "hourlyRate" | "dailyRate">,
): LaborLine[] {
  if (isManualTotal(total)) {
    if (total.price !== null) return [{ qty: null, unit: null, unitPrice: total.price, amount: round2(total.price), laborUnit: null }];
    return [timeLine(total.qty!, laborUnitOf(total.unit)!, ctx)];
  }
  const sum = generalLaborSum(rows);
  const lines: LaborLine[] = [];
  if (sum.days > 0) lines.push(timeLine(sum.days, "day", ctx));
  if (sum.hours > 0) lines.push(timeLine(sum.hours, "hour", ctx));
  return lines;
}

/**
 * Ore di lavoro per il costo (margine). La manodopera generale: il totale scritto (dal prezzo si ricavano le ore con la
 * tariffa a ora) o la somma delle voci; piu' il tempo delle voci "Fornitura e posa" e delle manodopere a misura.
 * null se le ore non si possono sapere (prezzo scritto senza tariffa a ora).
 */
export function laborHoursForCost(rows: LaborRow[], total: LaborTotal | null | undefined, hourlyRate: number | null): number | null {
  let hours = 0;
  for (const r of rows) {
    const b = laborBucket(r);
    if (b !== "row" && b !== "priced") continue;
    hours += laborTime(r)! * (laborTimeUnit(r) === "day" ? HOURS_PER_DAY : 1);
  }
  if (isManualTotal(total)) {
    if (total.price !== null) {
      if (!hourlyRate) return null;
      hours += total.price / hourlyRate;
    } else {
      hours += total.qty! * (laborUnitOf(total.unit) === "day" ? HOURS_PER_DAY : 1);
    }
  } else {
    const sum = generalLaborSum(rows);
    hours += sum.hours + sum.days * HOURS_PER_DAY;
  }
  return round2(hours);
}

/** Ore stimate dal prezzo scritto: per mostrarle all'artigiano ("≈ 10 ore"). null senza tariffa a ora. */
export function hoursFromPrice(price: number, hourlyRate: number | null): number | null {
  return hourlyRate ? round2(price / hourlyRate) : null;
}

/**
 * Ore e giornate arrivate dalle voci dopo che il totale e' stato scritto: l'app non le aggiunge da sola, chiede.
 * null se non e' arrivato niente di nuovo.
 */
export function laborAddedSince(rows: LaborRow[], total: LaborTotal | null | undefined): LaborSum | null {
  if (!isManualTotal(total)) return null;
  const sum = generalLaborSum(rows);
  const hours = round2(Math.max(0, sum.hours - (total.seenHours ?? 0)));
  const days = round2(Math.max(0, sum.days - (total.seenDays ?? 0)));
  return hours > 0 || days > 0 ? { hours, days } : null;
}

/** Il totale aggiornato con le ore nuove, nella sua unita' (o in euro con la tariffa). null se non si puo' fare il conto. */
export function totalWithAdded(total: LaborTotal, added: LaborSum, ctx: Pick<PricingContext, "hourlyRate" | "dailyRate">): { qty: number | null; price: number | null } | null {
  if (total.price !== null) {
    const extraHours = added.hours > 0 ? (ctx.hourlyRate === null ? null : added.hours * ctx.hourlyRate) : 0;
    const extraDays = added.days > 0 ? (ctx.dailyRate === null ? null : added.days * ctx.dailyRate) : 0;
    if (extraHours === null || extraDays === null) return null;
    return { qty: null, price: round2(total.price + extraHours + extraDays) };
  }
  const unit = laborUnitOf(total.unit);
  if (!unit || total.qty === null) return null;
  // Nella stessa unita' si somma; l'altra unita' non si converte: si aggiunge solo se e' quella del totale.
  if (unit === "hour" && added.days > 0) return null;
  if (unit === "day" && added.hours > 0) return null;
  return { qty: round2(total.qty + (unit === "hour" ? added.hours : added.days)), price: null };
}
