import { snapshotOf, type SubSnapshot } from "@/modules/abbonamento/webhook";
import Stripe from "stripe";
import { z } from "zod";
import { pendingSwitchOf, type PendingSwitch } from "@/modules/abbonamento/switch";

const schema = z.object({
  STRIPE_SECRET_KEY: z.string().startsWith("sk_"),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_"),
  STRIPE_PRICE_ID: z.string().startsWith("price_"),
  STRIPE_PRICE_ID_ANNUAL: z.string().startsWith("price_"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

export type BillingEnv = { secretKey: string; webhookSecret: string; priceId: string; annualPriceId: string; serviceRoleKey: string };

/**
 * Chiavi dell'abbonamento: SOLO lato server. Separate dalle altre, cosi' se mancano si ferma solo l'abbonamento.
 * L'errore nomina le variabili, mai i valori.
 */
export function parseBillingEnv(source: Record<string, string | undefined>): BillingEnv {
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== undefined && v !== ""));
  const r = schema.safeParse(cleaned);
  if (!r.success) {
    const names = [...new Set(r.error.issues.map((i) => String(i.path[0])))].join(", ");
    throw new Error(`Variabili d'ambiente mancanti o non valide: ${names}`);
  }
  return {
    secretKey: r.data.STRIPE_SECRET_KEY,
    webhookSecret: r.data.STRIPE_WEBHOOK_SECRET,
    priceId: r.data.STRIPE_PRICE_ID,
    annualPriceId: r.data.STRIPE_PRICE_ID_ANNUAL,
    serviceRoleKey: r.data.SUPABASE_SERVICE_ROLE_KEY,
  };
}

export function getBillingEnv(): BillingEnv {
  return parseBillingEnv({
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    STRIPE_PRICE_ID: process.env.STRIPE_PRICE_ID,
    STRIPE_PRICE_ID_ANNUAL: process.env.STRIPE_PRICE_ID_ANNUAL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
}

export function stripeClient(env: BillingEnv): Stripe {
  return new Stripe(env.secretKey);
}

export type Interval = "month" | "year";

/** Cadenza scelta nel form: qualunque valore diverso da "year" vale il mensile (il prezzo lo sceglie sempre il server). */
export function toInterval(value: unknown): Interval {
  return value === "year" ? "year" : "month";
}

export function priceIdFor(env: BillingEnv, interval: Interval): string {
  return interval === "year" ? env.annualPriceId : env.priceId;
}

export type PlanPrices = { month: number; year: number };

/** Importi (euro, IVA inclusa) dei due prezzi letti da Stripe, cosi' la pagina non si disallinea mai. Null se non si riesce a leggerli. */
export async function loadPlanPrices(env: BillingEnv): Promise<PlanPrices | null> {
  try {
    const stripe = stripeClient(env);
    const [month, year] = await Promise.all([stripe.prices.retrieve(env.priceId), stripe.prices.retrieve(env.annualPriceId)]);
    if (month.unit_amount == null || year.unit_amount == null) return null;
    return { month: month.unit_amount / 100, year: year.unit_amount / 100 };
  } catch {
    return null;
  }
}

export type CurrentPlan = {
  interval: Interval;
  amount: number;
  card: { brand: string; last4: string } | null;
  /** Fine del periodo pagato (ISO): da li' parte un cambio di piano. */
  periodEnd: string | null;
  /** Cambio di piano gia' prenotato per la fine del periodo. */
  next: PendingSwitch | null;
  /** Ancora nei giorni gratis: il periodo finisce con la prova. */
  trial: boolean;
  /** L'abbonamento com'e' adesso su Stripe, per aggiornare la riga senza aspettare l'avviso. */
  live: SubSnapshot;
};

/** Cadenza, importo e carta dell'abbonamento in corso, letti da Stripe per la pagina Abbonamento. Null se non si riesce. */
export async function loadCurrentPlan(env: BillingEnv, subscriptionId: string): Promise<CurrentPlan | null> {
  try {
    const sub = await stripeClient(env).subscriptions.retrieve(subscriptionId, { expand: ["default_payment_method", "schedule"] });
    const price = sub.items.data[0]?.price;
    if (!price || price.unit_amount == null) return null;
    const pm = sub.default_payment_method;
    const card = pm && typeof pm !== "string" && pm.card ? { brand: pm.card.brand, last4: pm.card.last4 } : null;
    const end = sub.items.data[0]?.current_period_end;
    const next = pendingSwitchOf(sub.schedule, price.id, { month: env.priceId, year: env.annualPriceId }, Math.floor(Date.now() / 1000));
    return {
      interval: price.recurring?.interval === "year" ? "year" : "month",
      amount: price.unit_amount / 100,
      card,
      periodEnd: typeof end === "number" ? new Date(end * 1000).toISOString() : null,
      next,
      trial: sub.status === "trialing",
      live: snapshotOf(sub),
    };
  } catch {
    return null;
  }
}

/** Dove porta "Gestisci" su Stripe: la pagina generale o direttamente una delle sue schermate. */
export type PortalFlow = "home" | "plan" | "card" | "cancel";

export function toPortalFlow(value: unknown): PortalFlow {
  return value === "plan" || value === "card" || value === "cancel" ? value : "home";
}

/** Risparmio dell'annuale rispetto a dodici mesi, in percentuale intera (0 se non conviene). */
export function annualSaving(p: PlanPrices): number {
  const full = p.month * 12;
  return full > 0 ? Math.max(0, Math.round((1 - p.year / full) * 100)) : 0;
}

export type Receipt = { id: string; paidAt: string; amount: number; interval: Interval | null; pdf: string | null };
export type ReceiptsData = {
  details: { name: string; line1: string; postalCode: string; city: string; province: string; vat: string };
  receipts: Receipt[];
};

/** Intestazione e ricevute pagate del cliente, lette da Stripe per la pagina Ricevute. Null se non si riesce. */
export async function loadReceipts(env: BillingEnv, customerId: string): Promise<ReceiptsData | null> {
  try {
    const stripe = stripeClient(env);
    const [customer, invoices] = await Promise.all([
      stripe.customers.retrieve(customerId, { expand: ["tax_ids"] }),
      stripe.invoices.list({ customer: customerId, status: "paid", limit: 36 }),
    ]);
    if (customer.deleted) return null;
    const a = customer.address;
    const vat = customer.tax_ids?.data.find((t) => t.type === "eu_vat")?.value ?? "";
    return {
      details: {
        name: customer.name ?? "",
        line1: a?.line1 ?? "",
        postalCode: a?.postal_code ?? "",
        city: a?.city ?? "",
        province: a?.state ?? "",
        vat: vat.replace(/^IT/, ""),
      },
      receipts: invoices.data
        .filter((i) => i.amount_paid > 0)
        .map((i) => {
          // Dalla durata del periodo pagato: un anno o un mese.
          const period = i.lines.data[0]?.period;
          const days = period ? (period.end - period.start) / 86_400 : 0;
          return {
            id: i.id ?? "",
            paidAt: new Date((i.status_transitions?.paid_at ?? i.created) * 1000).toISOString(),
            amount: i.amount_paid / 100,
            interval: days > 300 ? "year" : days > 20 ? "month" : null,
            pdf: i.invoice_pdf ?? null,
          };
        }),
    };
  } catch {
    return null;
  }
}
