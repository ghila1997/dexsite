import { getBillingEnv, priceIdFor, stripeClient, toInterval } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { accessOf, trialEndForCheckout } from "@/modules/abbonamento/access";
import { BILLING_COLUMNS } from "@/modules/abbonamento/server";

const back = (origin: string, q = "") => Response.redirect(`${origin}/app/tu/abbonamento${q}`, 303);

/** "Abbonati": apre la pagina di pagamento di Stripe (form POST dalla pagina Abbonamento). */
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

  try {
    const stripe = stripeClient(env);
    let customer = row.stripe_customer_id;
    if (!customer) {
      const created = await stripe.customers.create({ email: user.email, metadata: { owner_id: user.id } }, { idempotencyKey: `customer-${user.id}` });
      customer = created.id;
      const { error } = await createAdminClient(env.serviceRoleKey).from("billing").update({ stripe_customer_id: customer }).eq("owner_id", user.id);
      if (error) return back(origin, "?errore=1");
    }
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer,
      client_reference_id: user.id,
      line_items: [{ price: priceIdFor(env, interval), quantity: 1 }],
      subscription_data: { metadata: { owner_id: user.id }, ...(trialEnd ? { trial_end: trialEnd } : {}) },
      // Dati per la fattura: partita IVA e indirizzo dell'impresa.
      tax_id_collection: { enabled: true },
      billing_address_collection: "required",
      customer_update: { name: "auto", address: "auto" },
      locale: "it",
      success_url: `${origin}/app/tu/abbonamento?esito=ok`,
      cancel_url: `${origin}/app/tu/abbonamento/piano`,
    });
    if (!session.url) return back(origin, "?errore=1");
    return Response.redirect(session.url, 303);
  } catch {
    return back(origin, "?errore=1");
  }
}
