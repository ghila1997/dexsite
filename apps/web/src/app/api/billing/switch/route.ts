import { getBillingEnv, priceIdFor, stripeClient } from "@/lib/stripe";
import { createClient } from "@/lib/supabase/server";
import { switchPhases, toSwitchAction } from "@/modules/abbonamento/switch";

/**
 * Cambio di piano a fine periodo (mensile ↔ annuale): "schedule" lo prenota per la data del prossimo addebito,
 * "undo" annulla quello prenotato. Il piano lo decide sempre il server: l'altro rispetto a quello di adesso.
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
  const action = toSwitchAction(form?.get("action"));
  if (!action) return back();

  const stripe = stripeClient(env);
  try {
    const sub = await stripe.subscriptions.retrieve(row.stripe_subscription_id);
    const scheduleId = typeof sub.schedule === "string" ? sub.schedule : (sub.schedule?.id ?? null);

    if (action === "undo") {
      // Il cambio prenotato sta tutto nella schedule: liberandola l'abbonamento resta com'e'.
      if (scheduleId) await stripe.subscriptionSchedules.release(scheduleId);
      return back();
    }

    // Disdetto o con il pagamento rifiutato: prima si sistema quello. In prova si puo': il cambio parte a fine prova.
    const trial = sub.status === "trialing";
    if ((sub.status !== "active" && !trial) || sub.cancel_at_period_end) return back("?errore=cambio");
    const item = sub.items.data[0];
    if (!item) return back("?errore=1");
    const target = item.price.recurring?.interval === "year" ? "month" : "year";
    const schedule = scheduleId
      ? await stripe.subscriptionSchedules.retrieve(scheduleId)
      : await stripe.subscriptionSchedules.create({ from_subscription: sub.id });
    const start = schedule.current_phase?.start_date ?? item.current_period_start;
    await stripe.subscriptionSchedules.update(schedule.id, {
      end_behavior: "release",
      phases: switchPhases(
        { priceId: item.price.id, quantity: item.quantity ?? 1, start, periodEnd: item.current_period_end, trial },
        { priceId: priceIdFor(env, target), interval: target },
      ),
    });
    return back();
  } catch {
    return back("?errore=1");
  }
}
