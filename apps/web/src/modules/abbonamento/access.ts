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
};

const EXPIRED: Access = { kind: "expired", active: false, until: null };
const FREE: Access = { kind: "free", active: true, until: null };

/**
 * L'abbonamento e' acceso solo quando il server sa far pagare (chiave di Stripe e i due prezzi, mensile e annuale, presenti).
 * Senza, nessuno viene bloccato: non si puo' chiedere di pagare a chi non ha modo di farlo.
 */
export function billingOn(env: Record<string, string | undefined>): boolean {
  return !!env.STRIPE_SECRET_KEY && !!env.STRIPE_PRICE_ID && !!env.STRIPE_PRICE_ID_ANNUAL;
}

/** Con l'abbonamento spento tutti risultano gratuiti. */
export function withSwitch(access: Access, on: boolean): Access {
  return on ? access : FREE;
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
  return EXPIRED;
}

const day = (d: Date) => new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", timeZone: "Europe/Rome" }).format(d);

export function statusText(a: Access): string {
  switch (a.kind) {
    case "free":
      return "Gratuito";
    case "trial":
      return a.until ? `In prova fino al ${day(a.until)}` : "In prova";
    case "active":
      return a.until ? `Attivo, si rinnova il ${day(a.until)}` : "Attivo";
    case "ending":
      return a.until ? `Disdetto, attivo fino al ${day(a.until)}` : "Disdetto";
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
