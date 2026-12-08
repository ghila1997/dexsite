import { getBillingEnv, stripeClient } from "@/lib/stripe";
import { createClient } from "@/lib/supabase/server";

/** "Gestisci": la pagina di Stripe per cambiare carta, scaricare le ricevute o disdire. */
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
  const { data: row } = await supabase.from("billing").select("stripe_customer_id").maybeSingle();
  if (!row?.stripe_customer_id) return back();
  try {
    const session = await stripeClient(env).billingPortal.sessions.create({
      customer: row.stripe_customer_id,
      locale: "it",
      return_url: `${origin}/app/tu/abbonamento`,
    });
    return Response.redirect(session.url, 303);
  } catch {
    return back("?errore=1");
  }
}
