import { getBillingEnv, stripeClient } from "@/lib/stripe";
import { createClient } from "@/lib/supabase/server";
import { normalizeVat, readDetails } from "@/modules/abbonamento/details";

/** Salva su Stripe l'intestazione delle ricevute (nome, indirizzo, partita IVA): vale dalle ricevute successive. */
export async function POST(request: Request) {
  const origin = new URL(request.url).origin;
  const page = `${origin}/app/tu/abbonamento/ricevute`;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.redirect(`${origin}/login`, 303);

  let env;
  try {
    env = getBillingEnv();
  } catch {
    return Response.redirect(`${origin}/app/tu/abbonamento?errore=config`, 303);
  }
  const { data: row } = await supabase.from("billing").select("stripe_customer_id").maybeSingle();
  if (!row?.stripe_customer_id) return Response.redirect(page, 303);
  const d = readDetails(await request.formData().catch(() => null));
  if (!d) return Response.redirect(`${page}/intestazione?errore=nome`, 303);
  const vat = normalizeVat(d.vat);
  if (vat === "invalid") return Response.redirect(`${page}/intestazione?errore=piva`, 303);

  const stripe = stripeClient(env);
  const customer = row.stripe_customer_id;
  try {
    await stripe.customers.update(customer, {
      name: d.name,
      address: { line1: d.line1, postal_code: d.postalCode, city: d.city, state: d.province, country: "IT" },
    });
    // Una sola partita IVA: si toglie quella vecchia se diversa, si aggiunge la nuova.
    const existing = (await stripe.customers.listTaxIds(customer, { limit: 10 })).data.filter((t) => t.type === "eu_vat");
    for (const t of existing) if (t.value !== vat) await stripe.customers.deleteTaxId(customer, t.id);
    if (vat && !existing.some((t) => t.value === vat)) await stripe.customers.createTaxId(customer, { type: "eu_vat", value: vat });
    return Response.redirect(`${page}?esito=salvato`, 303);
  } catch {
    return Response.redirect(`${page}/intestazione?errore=1`, 303);
  }
}
