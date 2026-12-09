import Stripe from "stripe";
import { z } from "zod";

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

export type CurrentPlan = { interval: Interval; amount: number };

/** Cadenza e importo dell'abbonamento in corso, letti da Stripe per la pagina Abbonamento. Null se non si riesce. */
export async function loadCurrentPlan(env: BillingEnv, subscriptionId: string): Promise<CurrentPlan | null> {
  try {
    const sub = await stripeClient(env).subscriptions.retrieve(subscriptionId);
    const price = sub.items.data[0]?.price;
    if (!price || price.unit_amount == null) return null;
    return { interval: price.recurring?.interval === "year" ? "year" : "month", amount: price.unit_amount / 100 };
  } catch {
    return null;
  }
}

/** Risparmio dell'annuale rispetto a dodici mesi, in percentuale intera (0 se non conviene). */
export function annualSaving(p: PlanPrices): number {
  const full = p.month * 12;
  return full > 0 ? Math.max(0, Math.round((1 - p.year / full) * 100)) : 0;
}
