import { redirect } from "next/navigation";
import { Suspense } from "react";
import { annualSaving, getBillingEnv, loadPlanPrices } from "@/lib/stripe";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { AutoRefresh } from "@/modules/documento/auto-refresh";
import { accessOf, billingOn, statusText, withSwitch } from "@/modules/abbonamento/access";
import { BILLING_COLUMNS } from "@/modules/abbonamento/server";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Abbonamento · Cantiere" };

type Search = Promise<{ esito?: string; errore?: string }>;

export default function SubscriptionPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="page">
      <SubHeader title="Abbonamento" />
      <Suspense fallback={<PageSkeleton hero rows={1} />}>
        <Subscription searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Subscription({ searchParams }: { searchParams: Search }) {
  const { esito, errore } = await searchParams;
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: row },
  ] = await Promise.all([sessionUser(supabase), supabase.from("billing").select(BILLING_COLUMNS).maybeSingle()]);
  if (!user) redirect("/login");
  const access = withSwitch(accessOf(row, new Date()), billingOn(process.env));
  const paying = access.kind === "active" || access.kind === "ending" || access.kind === "past_due";
  const canSubscribe = access.kind === "trial" || access.kind === "expired";
  // Tornato da Stripe prima che arrivi l'avviso: si aspetta qualche secondo.
  const waiting = esito === "ok" && canSubscribe;
  const prices = canSubscribe && !waiting ? await planPrices() : null;

  return (
    <>
      <section className="tile hero stack sub-hero">
        <span className="sub-kick">Il tuo abbonamento</span>
        <strong className={access.active ? "sub-status" : "sub-status off"}>{waiting ? "Attivazione in corso…" : statusText(access)}</strong>
        {access.kind !== "free" && <span className="muted">{prices ? `${euro(prices.month)} al mese + IVA` : "Abbonamento mensile o annuale"} · disdici quando vuoi</span>}
        {waiting && <p className="muted">Pagamento ricevuto. Tra qualche secondo l&apos;abbonamento risulta attivo.</p>}
        {access.kind === "expired" && !waiting && (
          <p className="muted">Vedi e scarichi tutto come sempre. Per far leggere i vocali all&apos;AI e inviare i preventivi serve l&apos;abbonamento.</p>
        )}
        {access.kind === "past_due" && <p className="warn-text">Il pagamento non è riuscito: aggiorna la carta da Gestisci abbonamento.</p>}
        {errore === "config" && (
          <p role="alert" className="error">
            L&apos;abbonamento non è ancora disponibile. Riprova più tardi.
          </p>
        )}
        {errore === "1" && (
          <p role="alert" className="error">
            Qualcosa non è andato. Riprova.
          </p>
        )}
        {canSubscribe && !waiting && (
          <form action="/api/billing/checkout" method="post" className="sub-plans">
            <button type="submit" name="interval" value="month" className="btn wide">
              {prices ? `Mensile · ${euro(prices.month)} al mese` : "Abbonati ogni mese"}
            </button>
            <button type="submit" name="interval" value="year" className="btn ghost wide">
              {prices ? `Annuale · ${euro(prices.year)} all'anno` : "Abbonati per un anno"}
              {prices && annualSaving(prices) > 0 && <small> · risparmi il {annualSaving(prices)}%</small>}
            </button>
          </form>
        )}
        {paying && row?.stripe_customer_id && (
          <form action="/api/billing/portal" method="post">
            <button type="submit" className="btn ghost wide">
              Gestisci abbonamento
            </button>
          </form>
        )}
        {access.kind === "free" && <p className="muted">Questo account non paga l&apos;abbonamento.</p>}
      </section>

      {access.kind !== "free" && (
        <section className="tile stack-sm sub-list">
          <strong>Cosa comprende</strong>
          <span>Vocali letti dall&apos;AI, senza limiti</span>
          <span>Preventivi in PDF da inviare al cliente</span>
          <span>Listino, attività e statistiche</span>
          <span className="muted">Il pagamento avviene su Stripe. Da Gestisci abbonamento cambi carta, scarichi le ricevute o disdici.</span>
        </section>
      )}
      <AutoRefresh active={waiting} everyMs={2500} />
    </>
  );
}

const euro = (n: number) => new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);

async function planPrices() {
  try {
    return await loadPlanPrices(getBillingEnv());
  } catch {
    return null;
  }
}
