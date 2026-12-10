import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getBillingEnv, loadPlanPrices } from "@/lib/stripe";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { Icon } from "@/modules/aspetto/icons";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { day, trialEndForCheckout } from "@/modules/abbonamento/access";
import { billingErrors, billingLines, billingName, fromRow } from "@/modules/abbonamento/fiscal";
import { FlowSteps } from "@/modules/abbonamento/flow-steps";
import { euro, VAT_NOTE } from "@/modules/abbonamento/plan";
import { loadAccess } from "@/modules/abbonamento/server";
import { SubmitButton } from "@/modules/abbonamento/submit-button";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Riepilogo · Cantiere" };

type Search = Promise<{ piano?: string }>;

/** Passo 3 di 3: piano, quando si paga, a chi va la fattura. Poi Stripe, solo per la carta. */
export default function SummaryPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="page">
      <SubHeader title="Abbonati" />
      <Suspense fallback={<PageSkeleton rows={3} />}>
        <Summary searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Summary({ searchParams }: { searchParams: Search }) {
  const { piano } = await searchParams;
  const plan = piano === "month" ? "month" : "year";
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    access,
    { data: row },
  ] = await Promise.all([sessionUser(supabase), loadAccess(supabase), supabase.from("billing_details").select("*").maybeSingle()]);
  if (!user) redirect("/login");
  if (access.kind !== "trial" && access.kind !== "expired") redirect("/app/tu/abbonamento");
  const details = row ? fromRow(row) : null;
  if (!details || Object.keys(billingErrors(details)).length > 0) redirect(`/app/tu/abbonamento/piano/dati?piano=${plan}`);

  const now = new Date();
  let prices = null;
  try {
    prices = await loadPlanPrices(getBillingEnv());
  } catch {
    prices = null;
  }
  const price = prices ? euro(plan === "year" ? prices.year : prices.month) : "—";
  const trialEnd = trialEndForCheckout(access, now);
  const [address, ids] = billingLines(details);

  return (
    <>
      <FlowSteps step={3} />
      <h1 className="sub-title">Controlla e conferma</h1>
      <dl className="tile plan-sum">
        <div>
          <dt>Piano</dt>
          <dd>
            {plan === "year" ? "Annuale" : "Mensile"} · {price}
            {plan === "year" ? " all'anno" : " al mese"}
          </dd>
        </div>
        {trialEnd ? (
          <div>
            <dt>Primo addebito</dt>
            <dd>
              {price} il {day(new Date(trialEnd * 1000), now)}, alla fine della prova
            </dd>
          </div>
        ) : (
          <div>
            <dt>Paghi oggi</dt>
            <dd>{price}</dd>
          </div>
        )}
        <div>
          <dt>Poi</dt>
          <dd>{plan === "year" ? "Ogni anno" : "Ogni mese"}, disdici quando vuoi</dd>
        </div>
      </dl>

      <section className="tile bill-card">
        <div className="bill-card-top">
          <span className="group-title">Fattura intestata a</span>
          <Link href={`/app/tu/abbonamento/piano/dati?piano=${plan}`} className="link">
            Modifica
          </Link>
        </div>
        <b>{billingName(details)}</b>
        <span className="muted">
          {address}
          <br />
          {ids}
        </span>
      </section>

      {details.kind === "person" && <p className="muted small-note">Hai 14 giorni per recedere dall&apos;abbonamento.</p>}

      <form action="/api/billing/checkout" method="post" className="sub-foot">
        <input type="hidden" name="interval" value={plan} />
        <SubmitButton label="Vai al pagamento con carta" busyLabel="Apro la pagina di Stripe…" wide />
        <span className="secure-note muted">
          <Icon name="lock" size={13} />
          La carta la inserisci sulla pagina sicura di Stripe
        </span>
        <span className="muted small-note">Continuando accetti le condizioni di vendita. {VAT_NOTE}</span>
      </form>
    </>
  );
}
