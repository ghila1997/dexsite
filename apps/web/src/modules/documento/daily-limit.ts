/**
 * Tetto di vocali elaborati (trascrizione + AI) per account e per giorno italiano: protegge dai costi dei provider
 * se qualcuno ne abusa. Il vocale oltre il tetto resta salvato e si elabora con Riprova dal giorno dopo.
 */
export const DEFAULT_DAILY_VOICE_LIMIT = 40;

/** Il tetto in uso: VOICE_DAILY_LIMIT (intero positivo, es. 2 nelle anteprime per provarlo), altrimenti 40. */
export function dailyVoiceLimit(env: Record<string, string | undefined> = process.env): number {
  const n = Number(env.VOICE_DAILY_LIMIT);
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_DAILY_VOICE_LIMIT;
}

/** L'inizio del giorno italiano in cui cade `now`, come istante ISO (UTC). */
export function romeDayStart(now: Date): string {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(now);
  const offset =
    new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Rome", timeZoneName: "longOffset" })
      .formatToParts(now)
      .find((p) => p.type === "timeZoneName")
      ?.value.replace("GMT", "") || "+00:00";
  return new Date(`${day}T00:00:00${offset}`).toISOString();
}

/** `othersToday`: vocali dell'account presi in carico oggi, escluso quello da elaborare (cosi' un Riprova non conta due volte). */
export function overLimit(othersToday: number, limit: number): boolean {
  return othersToday >= limit;
}

export function limitNote(limit: number): string {
  return `Hai fatto ${limit} vocali oggi: da domani riparte. Il vocale è salvato, tocca Riprova.`;
}
