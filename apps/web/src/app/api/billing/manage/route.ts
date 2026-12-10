import { getBillingEnv, stripeClient } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { canCancel, canResume, toCancelReason, toManageAction } from "@/modules/abbonamento/manage";
import { saveSnapshot } from "@/modules/abbonamento/server";
import { snapshotOf } from "@/modules/abbonamento/webhook";

/**
 * Disdetta ("cancel", a fine periodo, con il motivo facoltativo) e riattivazione ("resume") dall'app.
 * Lo stato nuovo si salva subito, senza aspettare l'avviso di Stripe, e si torna alla pagina Abbonamento.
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
  const { data: row } = await supabase.from("billing").select("stripe_subscription_id").maybeSingle();
  if (!row?.stripe_subscription_id) return back();
  const form = await request.formData().catch(() => null);
  const action = toManageAction(form?.get("action"));
  if (!action) return back();

  const stripe = stripeClient(env);
  try {
    const sub = await stripe.subscriptions.retrieve(row.stripe_subscription_id);
    const state = { status: sub.status, cancel_at_period_end: sub.cancel_at_period_end, cancel_at: sub.cancel_at };
    let updated;
    if (action === "cancel") {
      if (!canCancel(state)) return back();
      // Un cambio di piano prenotato si annulla: chi disdice non passa a un altro piano.
      const scheduleId = typeof sub.schedule === "string" ? sub.schedule : (sub.schedule?.id ?? null);
      if (scheduleId) await stripe.subscriptionSchedules.release(scheduleId);
      const reason = toCancelReason(form?.get("reason"));
      updated = await stripe.subscriptions.update(sub.id, {
        cancel_at_period_end: true,
        ...(reason ? { cancellation_details: { feedback: reason } } : {}),
      });
    } else {
      if (!canResume(state)) return back();
      // Svuotare la data di fine toglie la disdetta in tutti e due i modi in cui Stripe la scrive
      // (fine periodo o data dal portale). Insieme a cancel_at_period_end Stripe rifiuta la richiesta.
      updated = await stripe.subscriptions.update(sub.id, { cancel_at: "" });
    }
    try {
      await saveSnapshot(createAdminClient(env.serviceRoleKey), snapshotOf(updated));
    } catch {
      // ci pensa l'avviso di Stripe
    }
    return back(action === "resume" ? "?esito=riattivato" : "?esito=disdetto");
  } catch {
    return back("?errore=1");
  }
}
