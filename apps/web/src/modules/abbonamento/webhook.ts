/**
 * Avvisi di Stripe (webhook) → riga `billing`. Sicuro da ripetere e indifferente all'ordine di arrivo:
 * per ogni avviso si rilegge l'abbonamento da Stripe e si copia com'e' adesso.
 * Rete e database sono iniettati, cosi' la logica si prova senza.
 */

export type SubSnapshot = {
  /** Dai metadati messi alla creazione del pagamento; null per un abbonamento creato fuori dall'app. */
  ownerId: string | null;
  customerId: string;
  subscriptionId: string;
  status: string;
  cancelAtPeriodEnd: boolean;
  cancelAt: string | null;
  currentPeriodEnd: string | null;
};

export type WebhookEvent = { id: string; type: string; data: { object: unknown } };

export type WebhookDeps = {
  alreadyHandled(eventId: string): Promise<boolean>;
  markHandled(eventId: string, type: string): Promise<void>;
  fetchSubscription(subscriptionId: string): Promise<SubSnapshot>;
  /** Scrive lo stato sull'account; false se nessun account corrisponde. */
  save(s: SubSnapshot): Promise<boolean>;
};

export type WebhookResult = "ignored" | "duplicate" | "saved" | "no_owner";

/** Gli avvisi che cambiano l'abbonamento; gli altri si ignorano. */
export const HANDLED_EVENTS = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_failed",
] as const;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null;
const idOf = (v: unknown): string | null => (typeof v === "string" ? v : isObj(v) && typeof v.id === "string" ? v.id : null);

/** Da quale abbonamento parla l'avviso. */
export function subscriptionIdOf(event: WebhookEvent): string | null {
  const o = event.data.object;
  if (!isObj(o)) return null;
  if (event.type.startsWith("customer.subscription.")) return idOf(o);
  if (event.type === "checkout.session.completed") return o.mode === "subscription" ? idOf(o.subscription) : null;
  if (event.type.startsWith("invoice.")) {
    // Versioni nuove dell'API: invoice.parent.subscription_details.subscription; vecchie: invoice.subscription.
    const parent = isObj(o.parent) ? o.parent : null;
    const details = parent && isObj(parent.subscription_details) ? parent.subscription_details : null;
    return idOf(details?.subscription) ?? idOf(o.subscription);
  }
  return null;
}

const iso = (seconds: unknown): string | null => (typeof seconds === "number" ? new Date(seconds * 1000).toISOString() : null);

/** L'abbonamento di Stripe come lo salviamo. La fine del periodo sta sulla voce (API recenti) o sull'abbonamento. */
export function snapshotOf(sub: unknown): SubSnapshot {
  if (!isObj(sub) || typeof sub.id !== "string") throw new Error("Abbonamento non valido");
  const items = isObj(sub.items) && Array.isArray(sub.items.data) ? sub.items.data : [];
  const first = isObj(items[0]) ? items[0] : null;
  const metadata = isObj(sub.metadata) ? sub.metadata : {};
  const customerId = idOf(sub.customer);
  if (!customerId) throw new Error("Abbonamento senza cliente");
  return {
    ownerId: typeof metadata.owner_id === "string" ? metadata.owner_id : null,
    customerId,
    subscriptionId: sub.id,
    status: typeof sub.status === "string" ? sub.status : "incomplete",
    cancelAtPeriodEnd: sub.cancel_at_period_end === true,
    cancelAt: iso(sub.cancel_at),
    currentPeriodEnd: iso(first?.current_period_end) ?? iso(sub.current_period_end),
  };
}

export async function handleEvent(event: WebhookEvent, deps: WebhookDeps): Promise<WebhookResult> {
  if (!(HANDLED_EVENTS as readonly string[]).includes(event.type)) return "ignored";
  if (await deps.alreadyHandled(event.id)) return "duplicate";
  const subId = subscriptionIdOf(event);
  if (!subId) {
    await deps.markHandled(event.id, event.type);
    return "ignored";
  }
  const snapshot = await deps.fetchSubscription(subId);
  const saved = await deps.save(snapshot);
  // Segnato solo a lavoro fatto: se il salvataggio fallisce, Stripe rimanda l'avviso e si riprova.
  await deps.markHandled(event.id, event.type);
  return saved ? "saved" : "no_owner";
}

type LiveFields = { status: string | null; cancel_at_period_end: boolean; cancel_at: string | null; current_period_end: string | null };

/**
 * La riga con lo stato letto adesso da Stripe. Serve alla pagina Abbonamento quando si torna dal portale
 * prima che arrivi l'avviso: si mostra subito la verita' e si salva, senza aspettare il webhook.
 */
export function withLive<R extends LiveFields>(row: R, s: SubSnapshot): { row: R; changed: boolean } {
  const live: LiveFields = { status: s.status, cancel_at_period_end: s.cancelAtPeriodEnd, cancel_at: s.cancelAt, current_period_end: s.currentPeriodEnd };
  const same = (a: string | null, b: string | null) => (a && b ? new Date(a).getTime() === new Date(b).getTime() : a === b);
  const changed =
    row.status !== live.status ||
    row.cancel_at_period_end !== live.cancel_at_period_end ||
    !same(row.cancel_at, live.cancel_at) ||
    !same(row.current_period_end, live.current_period_end);
  return { row: changed ? { ...row, ...live } : row, changed };
}
