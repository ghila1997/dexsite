import { HOURS_PER_DAY, laborKind, laborUnitOf, round2, type PricedInput, type PricingContext } from "./pricing";

/**
 * Manodopera calcolata (decisione 2026-12-12).
 * Il tempo di lavoro sta sulle voci (`laborQty` + `laborUnit`, facoltativo). Dove va a finire:
 * - "general": nella riga "Manodopera" del preventivo, che l'app somma da sola;
 * - "row": dentro il prezzo della voce ("Fornitura e posa", `laborIncluded`);
 * - "priced": una manodopera a misura con il suo prezzo (9 €/m²) comprende gia' il lavoro: il tempo serve solo al margine;
 * - "none": tempo non detto, 0 (sola fornitura), oppure una riga di manodopera a tempo di prima (si paga da sola).
 * La manodopera generale scritta a mano (in ore, giornate o euro) vince sulla somma delle voci.
 * Una sola tariffa, a ore (decisione 2026-12-12): le giornate si scrivono e si dicono, ma contano come HOURS_PER_DAY ore
 * (una settimana = 5 giornate). La tariffa a giornata resta solo per le righe di manodopera a tempo di prima.
 */

export type LaborFields = {
  /** Tempo della voce: null = non detto, 0 = nessuna manodopera. */
  laborQty?: number | null;
  /** "ore" o "giornate". */
  laborUnit?: string | null;
  /** "Fornitura e posa": il tempo e' pagato nel prezzo della voce. */
  laborIncluded?: boolean;
  /** Tariffa a ora della posa inclusa nel prezzo della riga; null = la tariffa delle impostazioni. */
  laborRate?: number | null;
};

export type LaborRow = PricedInput & LaborFields & { quantity?: number | null };

export type LaborBucket = "general" | "row" | "priced" | "none";

/** Le ore di un tempo scritto in ore o in giornate (una giornata = HOURS_PER_DAY ore). */
export function toHours(qty: number, unit: string | null | undefined): number {
  return laborUnitOf(unit) === "day" ? qty * HOURS_PER_DAY : qty;
}

/** Il tempo della voce in ore, se ce n'e' uno maggiore di zero. */
export function laborHours(row: LaborFields): number | null {
  return row.laborQty !== null && row.laborQty !== undefined && row.laborQty > 0 ? toHours(row.laborQty, row.laborUnit) : null;
}

/** Una manodopera a misura con il suo prezzo scritto: il lavoro e' gia' nel prezzo. */
function pricedWork(row: LaborRow): boolean {
  return row.kind === "work" && row.unitPrice !== null;
}

/** Dove finisce il tempo di una voce. */
export function laborBucket(row: LaborRow): LaborBucket {
  if (laborKind(row) || row.kind === "expense") return "none";
  if (laborHours(row) === null) return "none";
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

/** Importo del tempo di una voce alla tariffa a ora; null se manca la tariffa o il tempo. */
export function laborAmount(row: LaborFields, ctx: Pick<PricingContext, "hourlyRate">): number | null {
  const hours = laborHours(row);
  const rate = laborRateOf(row, ctx);
  if (hours === null || rate === null) return null;
  return round2(hours * rate);
}

/** La tariffa a ora del tempo della riga: la sua se la posa e' inclusa nel prezzo e ne ha una, altrimenti quella delle impostazioni. */
export function laborRateOf(row: LaborFields, ctx: Pick<PricingContext, "hourlyRate">): number | null {
  if (row.laborIncluded && row.laborRate !== null && row.laborRate !== undefined) return row.laborRate;
  return ctx.hourlyRate;
}

/** Ore che vanno nella manodopera generale (le giornate gia' trasformate in ore). */
export function generalLaborSum(rows: LaborRow[]): number {
  let hours = 0;
  for (const r of rows) if (laborBucket(r) === "general") hours += laborHours(r)!;
  return round2(hours);
}

/** La manodopera generale scritta a mano (o detta "per fare tutto"): in ore, in giornate o in euro. */
export type LaborTotal = {
  qty: number | null;
  unit: string | null;
  price: number | null;
  /** Ore delle voci quando il totale e' stato scritto: quelle arrivate dopo si chiedono. */
  seenHours: number | null;
};

export const NO_LABOR_TOTAL: LaborTotal = { qty: null, unit: null, price: null, seenHours: null };

/** Il totale e' scritto (in tempo o in euro): vince sulla somma delle voci. */
export function isManualTotal(t: LaborTotal | null | undefined): t is LaborTotal {
  return !!t && (t.price !== null || (t.qty !== null && laborUnitOf(t.unit) !== null));
}

/** La riga "Manodopera" per il cliente. */
export type LaborLine = {
  /** Ore, o null quando e' scritto un prezzo. */
  qty: number | null;
  unit: "ore" | null;
  /** La tariffa a ora (o il prezzo scritto, a corpo). */
  unitPrice: number | null;
  amount: number | null;
};

/**
 * La riga "Manodopera": il prezzo scritto (a corpo), altrimenti le ore (scritte o somma delle voci) alla tariffa a ora.
 * Nessuna riga se non c'e' tempo.
 */
export function laborLine(rows: LaborRow[], total: LaborTotal | null | undefined, ctx: Pick<PricingContext, "hourlyRate">): LaborLine | null {
  if (isManualTotal(total) && total.price !== null) return { qty: null, unit: null, unitPrice: total.price, amount: round2(total.price) };
  const hours = isManualTotal(total) ? toHours(total.qty!, total.unit) : generalLaborSum(rows);
  if (hours <= 0) return null;
  const rate = ctx.hourlyRate;
  return { qty: round2(hours), unit: "ore", unitPrice: rate, amount: rate === null ? null : round2(hours * rate) };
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
    if (b === "row" || b === "priced") hours += laborHours(r)!;
  }
  if (isManualTotal(total)) {
    if (total.price !== null) {
      if (!hourlyRate) return null;
      hours += total.price / hourlyRate;
    } else hours += toHours(total.qty!, total.unit);
  } else hours += generalLaborSum(rows);
  return round2(hours);
}

/** Ore stimate dal prezzo scritto: per mostrarle all'artigiano ("≈ 10 ore"). null senza tariffa a ora. */
export function hoursFromPrice(price: number, hourlyRate: number | null): number | null {
  return hourlyRate ? round2(price / hourlyRate) : null;
}

/** Ore arrivate dalle voci dopo che il totale e' stato scritto: l'app non le aggiunge da sola, chiede. null se nessuna. */
export function laborAddedSince(rows: LaborRow[], total: LaborTotal | null | undefined): number | null {
  if (!isManualTotal(total)) return null;
  const added = round2(generalLaborSum(rows) - (total.seenHours ?? 0));
  return added > 0 ? added : null;
}

/**
 * Il totale con le ore nuove: in euro si aggiungono alla tariffa a ora (null se manca), in tempo si sommano in ore
 * (un totale in giornate diventa in ore: 2 giornate + 3 ore = 19 ore).
 */
export function totalWithAdded(
  total: LaborTotal,
  addedHours: number,
  ctx: Pick<PricingContext, "hourlyRate">,
): { qty: number | null; unit: "ore" | null; price: number | null } | null {
  if (total.price !== null) {
    if (ctx.hourlyRate === null) return null;
    return { qty: null, unit: null, price: round2(total.price + addedHours * ctx.hourlyRate) };
  }
  if (total.qty === null || !laborUnitOf(total.unit)) return null;
  return { qty: round2(toHours(total.qty, total.unit) + addedHours), unit: "ore", price: null };
}

const num = (n: number) => String(round2(n)).replace(".", ",");
const days = (n: number) => `${num(n)} ${n === 1 ? "giornata" : "giornate"}`;
const hrs = (n: number) => `${num(n)} ${n === 1 ? "ora" : "ore"}`;

/**
 * Il tempo come lo pensa l'artigiano: in giornate da HOURS_PER_DAY ore, con le ore tra parentesi per il conto.
 * "3 ore", "1 giornata (8 ore)", "1 giornata e 3 ore (11 ore)", "20 giornate (160 ore)".
 */
export function workTimeText(hours: number): string {
  if (hours < HOURS_PER_DAY) return hrs(hours);
  const full = Math.floor(round2(hours) / HOURS_PER_DAY);
  const rest = round2(hours - full * HOURS_PER_DAY);
  return `${days(full)}${rest > 0 ? ` e ${hrs(rest)}` : ""} (${hrs(hours)})`;
}

/** Sotto la riga Manodopera del preventivo, da 8 ore in su: "pari a 20 giornate da 8 ore". */
export function workDaysNote(hours: number): string | null {
  if (hours < HOURS_PER_DAY) return null;
  return `pari a ${days(round2(hours / HOURS_PER_DAY))} da ${HOURS_PER_DAY} ore`;
}
