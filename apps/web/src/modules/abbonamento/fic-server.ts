import type Stripe from "stripe";
import { paymentLabel, type BillingEnv } from "@/lib/stripe";
import type { createAdminClient } from "@/lib/supabase/admin";
import { ficClient, issueInvoice, type FicEnv, type IssueResult } from "./fic";
import { fromRow } from "./fiscal";

type Admin = ReturnType<typeof createAdminClient>;

const romeDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(d);
const longDay = (d: Date) => new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", day: "numeric", month: "long", year: "numeric" }).format(d);

/**
 * Fattura di un pagamento incassato (`invoice.paid` sopra 0 €). Il proprietario si trova dal cliente Stripe.
 * La riga in `billing_invoices` rende tutto ripetibile: un avviso ripetuto non fa una seconda fattura.
 */
export async function invoiceForPayment(invoice: Stripe.Invoice, admin: Admin, fic: FicEnv, env: Pick<BillingEnv, "priceId" | "annualPriceId">): Promise<IssueResult | "skipped"> {
  if (!invoice.id || invoice.amount_paid <= 0) return "skipped";
  const customer = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
  if (!customer) return "skipped";
  const paidAt = new Date((invoice.status_transitions?.paid_at ?? invoice.created) * 1000);
  const line = invoice.lines.data.find((l) => l.amount > 0) ?? invoice.lines.data[0];
  const from = line ? new Date(line.period.start * 1000) : paidAt;
  const to = line ? new Date((line.period.end - 1) * 1000) : paidAt;
  const prices = invoice.lines.data.map((l) => {
    const p = l.pricing?.price_details?.price;
    return typeof p === "string" ? p : (p?.id ?? null);
  });
  const id = invoice.id;
  const client = ficClient(fic);

  return issueInvoice(
    {
      async claim() {
        const { data: billing } = await admin.from("billing").select("owner_id").eq("stripe_customer_id", customer).maybeSingle();
        if (!billing) return null;
        await admin
          .from("billing_invoices")
          .upsert({ owner_id: billing.owner_id, stripe_invoice_id: id, amount_cents: invoice.amount_paid, paid_at: paidAt.toISOString() }, { onConflict: "stripe_invoice_id", ignoreDuplicates: true });
        const { data: row, error } = await admin.from("billing_invoices").select("owner_id, status, fic_document_id, attempts").eq("stripe_invoice_id", id).single();
        if (error || !row) throw new Error("Riga fattura non salvata");
        await admin.from("billing_invoices").update({ attempts: row.attempts + 1, updated_at: new Date().toISOString() }).eq("stripe_invoice_id", id);
        return { ownerId: row.owner_id, status: row.status, fic_document_id: row.fic_document_id };
      },
      async loadDetails(ownerId) {
        const { data } = await admin.from("billing_details").select("*").eq("owner_id", ownerId).maybeSingle();
        return data ? fromRow(data) : null;
      },
      input: (details) => ({
        details,
        amount: invoice.amount_paid / 100,
        date: romeDay(paidAt),
        label: paymentLabel(invoice.billing_reason, prices, env),
        period: `dal ${longDay(from)} al ${longDay(to)}`,
      }),
      async update(fields) {
        const { error } = await admin.from("billing_invoices").update({ ...fields, updated_at: new Date().toISOString() }).eq("stripe_invoice_id", id);
        if (error) throw new Error("Riga fattura non aggiornata");
      },
      create: client.create,
      send: client.send,
    },
    fic,
  );
}
