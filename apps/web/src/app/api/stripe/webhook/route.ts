import { getBillingEnv, stripeClient } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { webhookDeps } from "@/modules/abbonamento/server";
import { handleEvent } from "@/modules/abbonamento/webhook";

/**
 * Avvisi di Stripe. Senza la firma giusta si rifiuta (400). Un errore nel salvataggio torna 500, cosi' Stripe
 * rimanda l'avviso piu' tardi; lo stesso avviso arrivato due volte si elabora una volta sola.
 */
export async function POST(request: Request) {
  let env;
  try {
    env = getBillingEnv();
  } catch {
    return Response.json({ error: "config" }, { status: 503 });
  }
  const signature = request.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "signature" }, { status: 400 });
  // Il corpo esatto, non riletto come JSON: la firma si calcola sui byte.
  const body = await request.text();
  const stripe = stripeClient(env);
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, env.webhookSecret);
  } catch {
    return Response.json({ error: "signature" }, { status: 400 });
  }
  try {
    const result = await handleEvent(event, webhookDeps(createAdminClient(env.serviceRoleKey), stripe));
    return Response.json({ result });
  } catch {
    return Response.json({ error: "retry" }, { status: 500 });
  }
}
