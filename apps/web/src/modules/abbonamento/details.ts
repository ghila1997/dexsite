/** Intestazione delle ricevute (nome, indirizzo, partita IVA) modificata dall'app. Regole senza rete. */

export type BillingDetails = { name: string; line1: string; postalCode: string; city: string; province: string; vat: string };

/**
 * Partita IVA italiana come la vuole Stripe ("IT" + 11 cifre). Vuota → null (si toglie);
 * scritta male → "invalid". Accetta spazi e il prefisso IT.
 */
export function normalizeVat(input: string): string | null | "invalid" {
  const v = input.replace(/[\s.-]/g, "").toUpperCase().replace(/^IT/, "");
  if (!v) return null;
  return /^\d{11}$/.test(v) ? `IT${v}` : "invalid";
}

/** I campi del modulo, puliti; il nome e' obbligatorio (va sulla ricevuta). */
export function readDetails(form: FormData | null): BillingDetails | null {
  const get = (k: string) => String(form?.get(k) ?? "").trim().slice(0, 200);
  const d = { name: get("name"), line1: get("line1"), postalCode: get("postal_code"), city: get("city"), province: get("province").toUpperCase().slice(0, 2), vat: get("vat") };
  return d.name ? d : null;
}
