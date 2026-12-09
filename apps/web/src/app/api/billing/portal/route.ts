import type Stripe from "stripe";
import { getBillingEnv, stripeClient, toPortalFlow, type PortalFlow } from "@/lib/stripe";
import { createClient } from "@/lib/supabase/server";

/**
 * "Gestisci": la pagina di Stripe per cambiare carta, scaricare le ricevute o disdire.
 * Con `flow` si apre direttamente la schermata giusta (cambia piano, carta, disdetta); se Stripe la rifiuta, la pagina generale.
 */
export async function POST(request: Request) {
  const origin = new URL(request.url).origin;
  const back = (q = "") => Response.redirect(`${origin}/app/tu/abbonamento${q}`, 303);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.redirect(`${origin}/login`, 303);

  let env;
  try {
    env = getBillingEnv();
  } catch {
    return back("?errore=config");
  }
  const { data: row } = await supabase.from("billing").select("stripe_customer_id, stripe_subscription_id").maybeSingle();
  if (!row?.stripe_customer_id) return back();
  const form = await request.formData().catch(() => null);
  const flow = toPortalFlow(form?.get("flow"));
  const stripe = stripeClient(env);
  const base = { customer: row.stripe_customer_id, locale: "it" as const, return_url: `${origin}/app/tu/abbonamento` };
  const flowData = flowDataFor(flow, row.stripe_subscription_id, base.return_url);
  try {
    if (flowData) {
      try {
        return Response.redirect((await stripe.billingPortal.sessions.create({ ...base, flow_data: flowData })).url, 303);
      } catch {
        // Schermata non abilitata nel portale: si apre quella generale.
      }
    }
    return Response.redirect((await stripe.billingPortal.sessions.create(base)).url, 303);
  } catch {
    return back("?errore=1");
  }
}

function flowDataFor(flow: PortalFlow, subscription: string | null, returnUrl: string): Stripe.BillingPortal.SessionCreateParams.FlowData | undefined {
  const after = { type: "redirect" as const, redirect: { return_url: returnUrl } };
  if (flow === "card") return { type: "payment_method_update", after_completion: after };
  if (!subscription) return undefined;
  if (flow === "plan") return { type: "subscription_update", subscription_update: { subscription }, after_completion: after };
  if (flow === "cancel") return { type: "subscription_cancel", subscription_cancel: { subscription }, after_completion: after };
  return undefined;
}
