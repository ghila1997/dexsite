import type Stripe from "stripe";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import { accessOf, billingOn, withSwitch, type Access } from "./access";
import { snapshotOf, type SubSnapshot, type WebhookDeps } from "./webhook";

type UserClient = Awaited<ReturnType<typeof createClient>>;
type AdminClient = ReturnType<typeof createAdminClient>;

export const BILLING_COLUMNS = "free, trial_ends_at, status, cancel_at_period_end, cancel_at, current_period_end, stripe_customer_id, stripe_subscription_id";

/** Lo stato dell'abbonamento di chi e' entrato (RLS: solo la sua riga). */
export async function loadAccess(supabase: UserClient, now = new Date()): Promise<Access> {
  const { data } = await supabase.from("billing").select(BILLING_COLUMNS).maybeSingle();
  return withSwitch(accessOf(data, now), billingOn(process.env));
}

/** Il messaggio sul vocale non elaborato per abbonamento scaduto (si vede nella scheda del sopralluogo). */
export const NOT_ACTIVE_NOTE = "Abbonamento non attivo: abbonati da Impostazioni › Abbonamento, poi tocca Riprova.";

const LIVE = new Set(["active", "trialing", "past_due"]);

/** Scrive lo stato su `billing` con la chiave di servizio. Un abbonamento vecchio e finito non copre quello nuovo. */
export async function saveSnapshot(admin: AdminClient, s: SubSnapshot): Promise<boolean> {
  const query = admin.from("billing").select("owner_id, stripe_subscription_id, status");
  const { data: row, error } = s.ownerId ? await query.eq("owner_id", s.ownerId).maybeSingle() : await query.eq("stripe_customer_id", s.customerId).maybeSingle();
  if (error) throw new Error("Lettura dell'abbonamento non riuscita");
  if (!row) return false;
  if (row.stripe_subscription_id && row.stripe_subscription_id !== s.subscriptionId && LIVE.has(row.status ?? "") && !LIVE.has(s.status)) return true;
  const { error: upErr } = await admin
    .from("billing")
    .update({
      stripe_customer_id: s.customerId,
      stripe_subscription_id: s.subscriptionId,
      status: s.status,
      cancel_at_period_end: s.cancelAtPeriodEnd,
      cancel_at: s.cancelAt,
      current_period_end: s.currentPeriodEnd,
      updated_at: new Date().toISOString(),
    })
    .eq("owner_id", row.owner_id);
  if (upErr) throw new Error("Salvataggio dell'abbonamento non riuscito");
  return true;
}

export function webhookDeps(admin: AdminClient, stripe: Stripe): WebhookDeps {
  return {
    async alreadyHandled(id) {
      const { data, error } = await admin.from("stripe_events").select("id").eq("id", id).maybeSingle();
      if (error) throw new Error("Lettura degli avvisi non riuscita");
      return !!data;
    },
    async markHandled(id, type) {
      const { error } = await admin.from("stripe_events").upsert({ id, type }, { onConflict: "id", ignoreDuplicates: true });
      if (error) throw new Error("Salvataggio dell'avviso non riuscito");
    },
    fetchSubscription: async (id) => snapshotOf(await stripe.subscriptions.retrieve(id)),
    save: (s) => saveSnapshot(admin, s),
  };
}
