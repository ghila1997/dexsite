import Stripe from "stripe";
import { z } from "zod";

const schema = z.object({
  STRIPE_SECRET_KEY: z.string().startsWith("sk_"),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_"),
  STRIPE_PRICE_ID: z.string().startsWith("price_"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

export type BillingEnv = { secretKey: string; webhookSecret: string; priceId: string; serviceRoleKey: string };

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
    serviceRoleKey: r.data.SUPABASE_SERVICE_ROLE_KEY,
  };
}

export function getBillingEnv(): BillingEnv {
  return parseBillingEnv({
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
    STRIPE_PRICE_ID: process.env.STRIPE_PRICE_ID,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
}

export function stripeClient(env: BillingEnv): Stripe {
  return new Stripe(env.secretKey);
}
