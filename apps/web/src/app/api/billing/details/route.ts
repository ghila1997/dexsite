import { getBillingEnv, stripeClient } from "@/lib/stripe";
import { createClient } from "@/lib/supabase/server";
import { syncCustomer } from "@/modules/abbonamento/customer";
import { billingErrors, readBillingForm, toRow } from "@/modules/abbonamento/fiscal";

/**
 * Salva i dati di fatturazione (nostro database, poi il cliente Stripe se c'e' gia').
 * `next=riepilogo`: si e' nel percorso per abbonarsi, si va al riepilogo prima di pagare; altrimenti si torna ai dati.
 */
export async function POST(request: Request) {
  const origin = new URL(request.url).origin;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.redirect(`${origin}/login`, 303);

  const form = await request.formData().catch(() => null);
  const toSummary = form?.get("next") === "riepilogo";
  const plan = form?.get("piano") === "month" ? "month" : "year";
  const formPage = toSummary ? `${origin}/app/tu/abbonamento/piano/dati?piano=${plan}` : `${origin}/app/tu/abbonamento/dati`;
  const sep = toSummary ? "&" : "?";
  const d = readBillingForm(form);
  // Gli stessi controlli del modulo: arrivare qui con dati sbagliati vuol dire un modulo aggirato o vecchio.
  if (Object.keys(billingErrors(d)).length > 0) return Response.redirect(`${formPage}${sep}errore=dati`, 303);

  const { error } = await supabase
    .from("billing_details")
    .upsert({ owner_id: user.id, ...toRow(d), updated_at: new Date().toISOString() }, { onConflict: "owner_id" });
  if (error) return Response.redirect(`${formPage}${sep}errore=1`, 303);

  // Cliente Stripe gia' creato: si aggiorna subito. Se non riesce, il checkout lo riprova prima di pagare.
  const { data: row } = await supabase.from("billing").select("stripe_customer_id").maybeSingle();
  if (row?.stripe_customer_id) {
    try {
      await syncCustomer(stripeClient(getBillingEnv()), row.stripe_customer_id, d);
    } catch {
      // non blocca: i dati sono salvati da noi
    }
  }
  return Response.redirect(toSummary ? `${origin}/app/tu/abbonamento/piano/riepilogo?piano=${plan}` : `${origin}/app/tu/abbonamento/dati?esito=salvato`, 303);
}
