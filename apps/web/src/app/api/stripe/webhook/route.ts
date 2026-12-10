import { getBillingEnv, stripeClient } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { ficEnv } from "@/modules/abbonamento/fic";
import { invoiceForPayment } from "@/modules/abbonamento/fic-server";
import { webhookDeps } from "@/modules/abbonamento/server";
import { handleEvent } from "@/modules/abbonamento/webhook";

/**
 * Avvisi di Stripe. Senza la firma giusta si rifiuta (400). Un errore nel salvataggio torna 500, cosi' Stripe
 * rimanda l'avviso piu' tardi; lo stesso avviso arrivato due volte si elabora una volta sola.
 * Con Fatture in Cloud configurato (variabili FIC_*), un pagamento incassato diventa una fattura elettronica:
 * prima della fattura, cosi' se Fatture in Cloud non risponde l'avviso torna indietro e si riprova.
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
    const admin = createAdminClient(env.serviceRoleKey);
    const fic = ficEnv(process.env);
    if (fic && event.type === "invoice.paid") await invoiceForPayment(event.data.object, admin, fic, env);
    const result = await handleEvent(event, webhookDeps(admin, stripe));
    return Response.json({ result });
  } catch {
    return Response.json({ error: "retry" }, { status: 500 });
  }
}
