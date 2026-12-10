/**
 * Chi puo' usare l'app a pagamento: l'unico punto che lo decide (rotte del server e interfaccia lo chiedono qui).
 * La riga `billing` e' la copia locale dello stato di Stripe, aggiornata dagli avvisi (webhook).
 */
export type BillingRow = {
  free: boolean;
  trial_ends_at: string;
  status: string | null;
  cancel_at_period_end: boolean;
  cancel_at: string | null;
  current_period_end: string | null;
};

export type AccessKind = "free" | "trial" | "active" | "ending" | "past_due" | "expired";

export type Access = {
  kind: AccessKind;
  /** Si possono usare AI e PDF da inviare. */
  active: boolean;
  /** Fino a quando: fine della prova, rinnovo o ultimo giorno dopo la disdetta. */
  until: Date | null;
  /** Solo per "expired": c'era stato un abbonamento (terminato), non solo la prova. */
  lapsed?: boolean;
  /** Solo per "free": abbonamento spento per tutti (prova gratuita con i primi artigiani), non un account regalato. */
  beta?: boolean;
};

/** Durata della prova gratuita di ogni nuovo account (la crea `handle_new_user`). */
export const TRIAL_DAYS = 30;

const EXPIRED: Access = { kind: "expired", active: false, until: null };
const FREE: Access = { kind: "free", active: true, until: null };
const BETA: Access = { ...FREE, beta: true };

/**
 * L'abbonamento e' acceso solo se lo si accende apposta (`BILLING_ENABLED=true`) e il server sa far pagare
 * (chiave di Stripe e i due prezzi presenti). Spento finche' non c'e' la partita IVA: prova gratuita per tutti.
 * Senza chiavi resta spento anche con la variabile: non si puo' chiedere di pagare a chi non ha modo di farlo.
 */
export function billingOn(env: Record<string, string | undefined>): boolean {
  return env.BILLING_ENABLED === "true" && !!env.STRIPE_SECRET_KEY && !!env.STRIPE_PRICE_ID && !!env.STRIPE_PRICE_ID_ANNUAL;
}

/** Con l'abbonamento spento tutti usano l'app gratis e senza limiti (prova con i primi artigiani). */
export function withSwitch(access: Access, on: boolean): Access {
  return on ? access : BETA;
}

function date(s: string | null): Date | null {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function accessOf(row: BillingRow | null, now: Date): Access {
  // Senza riga non si apre nulla: meglio un "Abbonati" di troppo che AI gratis per errore.
  if (!row) return EXPIRED;
  if (row.free) return FREE;

  const period = date(row.current_period_end);
  if (row.status === "active" || row.status === "trialing") {
    const cancelAt = date(row.cancel_at) ?? (row.cancel_at_period_end ? period : null);
    if (cancelAt) return cancelAt > now ? { kind: "ending", active: true, until: cancelAt } : EXPIRED;
    return { kind: "active", active: true, until: period };
  }
  // Carta rifiutata: Stripe riprova per qualche giorno, poi passa a unpaid o canceled.
  if (row.status === "past_due") return { kind: "past_due", active: true, until: null };

  // Nessun abbonamento valido (mai fatto, disdetto, non pagato): vale la prova, se c'e' ancora.
  const trialEnd = date(row.trial_ends_at);
  if (trialEnd && trialEnd > now) return { kind: "trial", active: true, until: trialEnd };
  return row.status ? { ...EXPIRED, lapsed: true } : EXPIRED;
}

const yearOf = (d: Date) => new Intl.DateTimeFormat("it-IT", { year: "numeric", timeZone: "Europe/Rome" }).format(d);

/** "9 dicembre", con l'anno solo se non e' quello in corso ("9 dicembre 2027"): un rinnovo annuale senza anno sembra tra pochi giorni. */
export const day = (d: Date, now: Date) =>
  new Intl.DateTimeFormat("it-IT", {
    day: "numeric",
    month: "long",
    ...(yearOf(d) !== yearOf(now) ? { year: "numeric" as const } : {}),
    timeZone: "Europe/Rome",
  }).format(d);

export function statusText(a: Access, now: Date = new Date()): string {
  switch (a.kind) {
    case "free":
      return a.beta ? "Prova gratuita, tutto incluso" : "Gratuito";
    case "trial":
      return a.until ? `In prova fino al ${day(a.until, now)}` : "In prova";
    case "active":
      return a.until ? `Attivo, prossimo addebito il ${day(a.until, now)}` : "Attivo";
    case "ending":
      return a.until ? `Disdetto, attivo fino al ${day(a.until, now)}` : "Disdetto";
    case "past_due":
      return "Pagamento non riuscito: aggiorna la carta";
    case "expired":
      return "Scaduto";
  }
}

/** Giorni di prova rimasti (arrotondati per eccesso), per l'avviso in Home; null se non e' in prova. */
export function trialDaysLeft(a: Access, now: Date): number | null {
  if (a.kind !== "trial" || !a.until) return null;
  return Math.max(0, Math.ceil((a.until.getTime() - now.getTime()) / 86_400_000));
}

/** Stripe accetta una fine prova nel Checkout solo se e' ad almeno 48 ore; sotto si tiene un margine di un'ora. */
const MIN_TRIAL_MS = 49 * 3_600_000;

/**
 * Chi si abbona durante la prova non perde i giorni che restano: il primo addebito parte a fine prova.
 * Restituisce la fine prova in secondi (per `subscription_data.trial_end`), o null se si addebita subito
 * (prova finita o troppo vicina alla fine per Stripe).
 */
export function trialEndForCheckout(a: Access, now: Date): number | null {
  if (a.kind !== "trial" || !a.until) return null;
  if (a.until.getTime() - now.getTime() < MIN_TRIAL_MS) return null;
  return Math.floor(a.until.getTime() / 1000);
}

export type Banner = {
  /** calm: prova con tanti giorni davanti; warn: ultimi giorni, prova finita, pagamento rifiutato. */
  tone: "calm" | "warn";
  title: string;
  sub: string | null;
  cta: string;
  href: string;
  /** Parte della prova che resta (0..1), per la barretta; null se non serve. */
  progress: number | null;
};

/**
 * Il banner in cima alle pagine principali. Si vede in prova (calmo, poi d'avviso negli ultimi 3 giorni),
 * a prova o abbonamento finiti e con la carta rifiutata; con l'abbonamento attivo non c'e'.
 */
export function bannerOf(a: Access, now: Date): Banner | null {
  if (a.kind === "trial") {
    const days = trialDaysLeft(a, now) ?? 0;
    if (days > 3)
      return { tone: "calm", title: `Prova gratuita · ${days} giorni`, sub: null, cta: "Abbonati", href: "/app/tu/abbonamento", progress: Math.min(1, days / TRIAL_DAYS) };
    const when = days <= 0 ? "oggi" : days === 1 ? "domani" : `tra ${days} giorni`;
    return { tone: "warn", title: `La prova finisce ${when}`, sub: "Poi AI e invio dei PDF si fermano", cta: "Abbonati", href: "/app/tu/abbonamento/piano", progress: null };
  }
  if (a.kind === "expired")
    return {
      tone: "warn",
      title: a.lapsed ? "Abbonamento terminato" : "La prova è finita",
      sub: "AI e invio dei PDF sono in pausa",
      cta: "Scegli il piano",
      href: "/app/tu/abbonamento",
      progress: null,
    };
  if (a.kind === "past_due") return { tone: "warn", title: "Pagamento non riuscito", sub: "Aggiorna la carta per non fermarti", cta: "Aggiorna", href: "/app/tu/abbonamento", progress: null };
  return null;
}
