import { getBillingEnv, priceIdFor, stripeClient, toInterval } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { accessOf, trialEndForCheckout } from "@/modules/abbonamento/access";
import { ensureCustomer, syncCustomer } from "@/modules/abbonamento/customer";
import { billingErrors, fromRow } from "@/modules/abbonamento/fiscal";
import { BILLING_COLUMNS } from "@/modules/abbonamento/server";

const back = (origin: string, q = "") => Response.redirect(`${origin}/app/tu/abbonamento${q}`, 303);

/**
 * "Vai al pagamento con carta" dal riepilogo: apre Stripe Checkout solo per la carta.
 * I dati di fatturazione li ha gia' chiesti l'app (senza, si torna al modulo) e si copiano sul cliente Stripe.
 */
export async function POST(request: Request) {
  const origin = new URL(request.url).origin;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.redirect(`${origin}/login`, 303);

  const interval = toInterval((await request.formData().catch(() => null))?.get("interval"));
  let env;
  try {
    env = getBillingEnv();
  } catch {
    return back(origin, "?errore=config");
  }
  const { data: row } = await supabase.from("billing").select(BILLING_COLUMNS).maybeSingle();
  if (!row) return back(origin, "?errore=1");
  // Gia' abbonato (anche disdetto ma ancora attivo, o con la carta da aggiornare): si gestisce dal portale.
  const now = new Date();
  const access = accessOf(row, now);
  const kind = access.kind;
  if (kind === "free" || kind === "active" || kind === "ending" || kind === "past_due") return back(origin);
  // In prova: il primo addebito a fine prova, cosi' abbonarsi prima non fa perdere giorni.
  const trialEnd = trialEndForCheckout(access, now);
  const { data: saved } = await supabase.from("billing_details").select("*").maybeSingle();
  const details = saved ? fromRow(saved) : null;
  if (!details || Object.keys(billingErrors(details)).length > 0) return Response.redirect(`${origin}/app/tu/abbonamento/piano/dati?piano=${interval}`, 303);

  try {
    const stripe = stripeClient(env);
    const customer = await ensureCustomer(stripe, user, row.stripe_customer_id, async (id) => {
      const { error } = await createAdminClient(env.serviceRoleKey).from("billing").update({ stripe_customer_id: id }).eq("owner_id", user.id);
      return !error;
    });
    if (!customer) return back(origin, "?errore=1");
    await syncCustomer(stripe, customer, details);
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer,
      client_reference_id: user.id,
      line_items: [{ price: priceIdFor(env, interval), quantity: 1 }],
      subscription_data: { metadata: { owner_id: user.id }, ...(trialEnd ? { trial_end: trialEnd } : {}) },
      locale: "it",
      success_url: `${origin}/app/tu/abbonamento?esito=ok`,
      cancel_url: `${origin}/app/tu/abbonamento/piano/riepilogo?piano=${interval}`,
    });
    if (!session.url) return back(origin, "?errore=1");
    return Response.redirect(session.url, 303);
  } catch {
    return back(origin, "?errore=1");
  }
}
