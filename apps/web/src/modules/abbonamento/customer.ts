import type Stripe from "stripe";
import { billingName, type BillingDetails } from "./fiscal";

/**
 * Copia i dati di fatturazione sul cliente Stripe: nome, indirizzo, partita IVA (una sola) e, nei metadati,
 * codice fiscale, codice SDI e PEC. La fattura vera la fa Fatture in Cloud dai nostri dati; su Stripe servono
 * per le sue ricevute e per avere tutto in un posto.
 */
export async function syncCustomer(stripe: Stripe, customer: string, d: BillingDetails): Promise<void> {
  await stripe.customers.update(customer, {
    name: billingName(d),
    address: { line1: d.addressLine, postal_code: d.postalCode, city: d.city, state: d.province, country: "IT" },
    metadata: {
      billing_kind: d.kind,
      tax_code: d.taxCode,
      sdi_code: d.kind === "company" ? d.sdiCode : "",
      pec: d.kind === "company" ? d.pec : "",
    },
  });
  const vat = d.kind === "company" && d.vatNumber ? `IT${d.vatNumber}` : null;
  const existing = (await stripe.customers.listTaxIds(customer, { limit: 10 })).data.filter((t) => t.type === "eu_vat");
  for (const t of existing) if (t.value !== vat) await stripe.customers.deleteTaxId(customer, t.id);
  if (vat && !existing.some((t) => t.value === vat)) await stripe.customers.createTaxId(customer, { type: "eu_vat", value: vat });
}

/** Il cliente Stripe dell'account: lo crea la prima volta (stessa chiave di idempotenza del checkout). */
export async function ensureCustomer(
  stripe: Stripe,
  user: { id: string; email?: string | null },
  current: string | null,
  save: (customerId: string) => Promise<boolean>,
): Promise<string | null> {
  if (current) return current;
  const created = await stripe.customers.create({ email: user.email ?? undefined, metadata: { owner_id: user.id } }, { idempotencyKey: `customer-${user.id}` });
  return (await save(created.id)) ? created.id : null;
}
