/**
 * Cambio di piano (mensile ↔ annuale) a fine periodo: il periodo gia' pagato si finisce, alla data del prossimo
 * addebito parte il piano nuovo a prezzo pieno. Niente conti a giorni, niente soldi persi.
 * Su Stripe e' una "subscription schedule" a due fasi: la fase di adesso fino alla fine del periodo, poi il prezzo
 * nuovo; finita la seconda fase l'abbonamento torna libero (release) e si rinnova da solo sul prezzo nuovo.
 * Qui solo i conti, senza rete: le chiamate a Stripe stanno nella route.
 */

export type Interval = "month" | "year";

/**
 * La fase in corso, come la legge la route da Stripe (secondi Unix). `trial`: ancora nei giorni gratis, che finiscono
 * con il periodo: la prima fase li deve tenere, altrimenti riscrivendola Stripe farebbe pagare subito.
 */
export type CurrentPhase = { priceId: string; quantity: number; start: number; periodEnd: number; trial?: boolean };

export type SchedulePhase = {
  items: { price: string; quantity: number }[];
  start_date?: number;
  end_date?: number;
  trial_end?: number;
  duration?: { interval: Interval; interval_count: number };
  proration_behavior: "none";
};

/** Le due fasi da scrivere sulla schedule: adesso fino a fine periodo, poi un giro del piano nuovo. */
export function switchPhases(current: CurrentPhase, target: { priceId: string; interval: Interval }): SchedulePhase[] {
  if (current.periodEnd <= current.start) throw new Error("Periodo non valido");
  return [
    {
      items: [{ price: current.priceId, quantity: current.quantity }],
      start_date: current.start,
      end_date: current.periodEnd,
      ...(current.trial ? { trial_end: current.periodEnd } : {}),
      proration_behavior: "none",
    },
    {
      items: [{ price: target.priceId, quantity: current.quantity }],
      duration: { interval: target.interval, interval_count: 1 },
      proration_behavior: "none",
    },
  ];
}

export type PendingSwitch = { interval: Interval; from: string };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null;
const idOf = (v: unknown): string | null => (typeof v === "string" ? v : isObj(v) && typeof v.id === "string" ? v.id : null);

/**
 * Il cambio gia' prenotato, letto dalla schedule dell'abbonamento: la prima fase che parte dopo adesso con un prezzo
 * diverso da quello di adesso. Null se non c'e' (o se la schedule non e' nostra: prezzo sconosciuto).
 */
export function pendingSwitchOf(
  schedule: unknown,
  currentPriceId: string,
  prices: { month: string; year: string },
  nowSeconds: number,
): PendingSwitch | null {
  if (!isObj(schedule) || (schedule.status !== "active" && schedule.status !== "not_started")) return null;
  const phases = Array.isArray(schedule.phases) ? schedule.phases.filter(isObj) : [];
  for (const phase of phases) {
    if (typeof phase.start_date !== "number" || phase.start_date <= nowSeconds) continue;
    const items = Array.isArray(phase.items) ? phase.items.filter(isObj) : [];
    const price = idOf(items[0]?.price);
    if (!price || price === currentPriceId) continue;
    const interval = price === prices.year ? "year" : price === prices.month ? "month" : null;
    if (!interval) return null;
    return { interval, from: new Date(phase.start_date * 1000).toISOString() };
  }
  return null;
}

/** Cosa si puo' fare dal form: prenotare il cambio verso l'altro piano o annullare quello prenotato. */
export type SwitchAction = "schedule" | "undo";

export function toSwitchAction(value: unknown): SwitchAction | null {
  return value === "schedule" || value === "undo" ? value : null;
}
