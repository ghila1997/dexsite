/**
 * Stato del preventivo: come va il lavoro. Riguarda il preventivo, non il sopralluogo
 * (il sopralluogo "aperto/chiuso" dice solo se si possono ancora aggiungere vocali).
 * Da preparare -> Inviato -> Accettato oppure Perso (con motivo). Il "follow-up" non e' uno stato:
 * e' un promemoria che si calcola dai giorni passati dall'invio.
 */

export const QUOTE_STATUSES = ["draft", "sent", "accepted", "lost"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

export const LOST_REASONS = ["price", "time", "no_reply", "postponed", "other"] as const;
export type LostReason = (typeof LOST_REASONS)[number];

export const STATUS_LABEL: Record<QuoteStatus, string> = {
  draft: "Da preparare",
  sent: "Inviato",
  accepted: "Accettato",
  lost: "Perso",
};

export const LOST_REASON_LABEL: Record<LostReason, string> = {
  price: "Prezzo",
  time: "Tempi",
  no_reply: "Nessuna risposta",
  postponed: "Rimandato dal cliente",
  other: "Altro",
};

/** Dopo quanti giorni dall'invio, senza risposta, il preventivo va risentito. */
export const FOLLOW_UP_DAYS = 7;

export function toStatus(v: unknown): QuoteStatus {
  return typeof v === "string" && (QUOTE_STATUSES as readonly string[]).includes(v) ? (v as QuoteStatus) : "draft";
}

export function toLostReason(v: unknown): LostReason | null {
  return typeof v === "string" && (LOST_REASONS as readonly string[]).includes(v) ? (v as LostReason) : null;
}

const DAY = 24 * 60 * 60 * 1000;

/** Giorni interi passati da `iso` a `now` (0 se la data manca o e' nel futuro). */
export function daysSince(iso: string | null | undefined, now: Date): number {
  if (!iso) return 0;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 0;
  return Math.max(0, Math.floor((now.getTime() - t) / DAY));
}

/** Un preventivo inviato da almeno FOLLOW_UP_DAYS giorni e ancora senza risposta va risentito. */
export function needsFollowUp(status: QuoteStatus, sentAt: string | null, now: Date): boolean {
  return status === "sent" && daysSince(sentAt, now) >= FOLLOW_UP_DAYS;
}

/** Il campo da scrivere nel database quando si passa a un nuovo stato (date e motivo coerenti). */
export function statusPatch(next: QuoteStatus, reason: LostReason | null, now: Date) {
  const at = now.toISOString();
  return {
    status: next,
    sent_at: next === "draft" ? null : undefined,
    decided_at: next === "accepted" || next === "lost" ? at : null,
    lost_reason: next === "lost" ? reason : null,
    ...(next === "sent" ? { sent_at: at } : {}),
  };
}

const romeDate = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Europe/Rome" });

/** Quanti giorni di calendario (a Roma) tra la data e oggi: 0 = oggi, 1 = ieri. Mai negativo. */
export function calendarDaysAgo(iso: string, now: Date): number {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return 0;
  const day = (d: Date) => {
    const [y, m, dd] = romeDate.format(d).split("-").map(Number);
    return Date.UTC(y, m - 1, dd);
  };
  return Math.max(0, Math.round((day(now) - day(t)) / DAY));
}

/** Data detta a parole: oggi, ieri, "3 dic" (giorni di calendario a Roma). */
export function relativeDay(iso: string, now: Date): string {
  const d = calendarDaysAgo(iso, now);
  if (d === 0) return "oggi";
  if (d === 1) return "ieri";
  return new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", timeZone: "Europe/Rome" }).format(new Date(iso));
}

export type DayGroup = "today" | "week" | "earlier";
export const DAY_GROUP_LABEL: Record<DayGroup, string> = { today: "Oggi", week: "Questa settimana", earlier: "Prima" };

/** In quale gruppo della Home va un lavoro: oggi, negli ultimi 7 giorni, prima (giorni di Roma). */
export function dayGroup(iso: string, now: Date): DayGroup {
  const d = calendarDaysAgo(iso, now);
  if (d === 0) return "today";
  return d < 7 ? "week" : "earlier";
}
