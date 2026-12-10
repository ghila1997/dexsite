/**
 * Pagamenti e fatture: i pagamenti incassati da Stripe uniti alla fattura emessa su Fatture in Cloud
 * (tabella `billing_invoices`). Senza fattura emessa resta la ricevuta di Stripe.
 */

export type InvoiceRow = { stripe_invoice_id: string; status: string; fic_number: string | null; sdi_status: string | null; pdf_url: string | null };
export type Payment = { id: string; paidAt: string; amount: number; label: string; pdf: string | null; chip: string; chipTone: "acc" | "warn" | "plain" };

const SDI_TEXT: Record<string, string> = { delivered: "consegnata", sent: "inviata", rejected: "scartata dallo SDI", not_delivered: "nel cassetto fiscale" };

export function mergePayments(stripe: { id: string; paidAt: string; amount: number; label: string; pdf: string | null }[], rows: InvoiceRow[]): Payment[] {
  const byId = new Map(rows.map((r) => [r.stripe_invoice_id, r]));
  return stripe.map((p) => {
    const r = byId.get(p.id);
    if (r?.fic_number) {
      const sdi = r.sdi_status ? SDI_TEXT[r.sdi_status] : null;
      return {
        ...p,
        pdf: r.pdf_url ?? p.pdf,
        chip: `Fattura n. ${r.fic_number}${sdi ? ` · ${sdi}` : ""}`,
        chipTone: r.sdi_status === "rejected" ? "warn" : "acc",
      };
    }
    if (r && r.status !== "sent") return { ...p, chip: "Fattura in preparazione", chipTone: "plain" };
    return { ...p, chip: "Ricevuta", chipTone: "plain" };
  });
}

/** Per anno, dal piu' recente. */
export function byYear<T extends { paidAt: string }>(list: T[]): [string, T[]][] {
  const map = new Map<string, T[]>();
  for (const p of list) map.set(p.paidAt.slice(0, 4), [...(map.get(p.paidAt.slice(0, 4)) ?? []), p]);
  return [...map.entries()];
}
