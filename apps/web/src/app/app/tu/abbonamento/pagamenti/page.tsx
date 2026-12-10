import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getBillingEnv, loadPayments, type StripePayment } from "@/lib/stripe";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { Icon } from "@/modules/aspetto/icons";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { day } from "@/modules/abbonamento/access";
import { byYear, mergePayments, type Payment } from "@/modules/abbonamento/payments";
import { euroCents } from "@/modules/abbonamento/plan";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Pagamenti e fatture · Cantiere" };

export default function PaymentsPage() {
  return (
    <main className="page">
      <SubHeader title="Pagamenti e fatture" />
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <Payments />
      </Suspense>
    </main>
  );
}

async function Payments() {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: row },
    { data: invoices },
  ] = await Promise.all([
    sessionUser(supabase),
    supabase.from("billing").select("stripe_customer_id").maybeSingle(),
    supabase.from("billing_invoices").select("stripe_invoice_id, status, fic_number, sdi_status, pdf_url"),
  ]);
  if (!user) redirect("/login");
  const now = new Date();
  let stripe: StripePayment[] | null = row?.stripe_customer_id ? null : [];
  if (row?.stripe_customer_id) {
    try {
      stripe = await loadPayments(getBillingEnv(), row.stripe_customer_id);
    } catch {
      stripe = null;
    }
  }
  if (!stripe)
    return (
      <p role="alert" className="error">
        Non riesco a leggere i pagamenti adesso. Riprova tra poco.
      </p>
    );
  const years = byYear(mergePayments(stripe, invoices ?? []));
  if (years.length === 0)
    return (
      <section className="tile stack-xs center">
        <b>Nessun pagamento</b>
        <span className="muted">I pagamenti e le loro fatture compariranno qui.</span>
      </section>
    );
  return (
    <>
      {years.map(([year, list]) => (
        <section key={year} className="stack-xs">
          <span className="group-title">{year}</span>
          <ul className="tile group rows">
            {list.map((p) => (
              <li key={p.id}>
                <PaymentRow p={p} now={now} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="muted small-note center">Le fatture elettroniche arrivano anche nel tuo cassetto fiscale.</p>
    </>
  );
}

function PaymentRow({ p, now }: { p: Payment; now: Date }) {
  const when = day(new Date(p.paidAt), now);
  const body = (
    <>
      <span className="row-text">
        <span className="row-title">{when}</span>
        <span className="row-sub pay-sub">
          {p.label}
          <span className={`pay-chip ${p.chipTone}`}>{p.chip}</span>
        </span>
      </span>
      <span className="rcpt-amount">{euroCents(p.amount)}</span>
      {p.pdf && <Icon name="down" size={18} />}
    </>
  );
  return p.pdf ? (
    <a href={p.pdf} className="rcpt-row" target="_blank" rel="noopener noreferrer" aria-label={`Scarica il documento del ${when}`}>
      {body}
    </a>
  ) : (
    <span className="rcpt-row">{body}</span>
  );
}
