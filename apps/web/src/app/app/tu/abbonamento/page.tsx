import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { getBillingEnv, loadCurrentPlan, loadPlanPrices, type CurrentPlan, type PlanPrices } from "@/lib/stripe";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { Icon } from "@/modules/aspetto/icons";
import { PortalRow, RefreshOnReturn } from "@/modules/abbonamento/portal-row";
import { CancelRow, ResumeForm } from "@/modules/abbonamento/manage-ui";
import { billingName, fromRow } from "@/modules/abbonamento/fiscal";
import { createAdminClient } from "@/lib/supabase/admin";
import { saveSnapshot } from "@/modules/abbonamento/server";
import { withLive, type SubSnapshot } from "@/modules/abbonamento/webhook";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { AutoRefresh } from "@/modules/documento/auto-refresh";
import { accessOf, billingOn, day, statusText, TRIAL_DAYS, trialDaysLeft, withSwitch, type Access } from "@/modules/abbonamento/access";
import { BILLING_COLUMNS } from "@/modules/abbonamento/server";
import { euro, INCLUDED } from "@/modules/abbonamento/plan";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Abbonamento · Cantiere" };

type Search = Promise<{ esito?: string; errore?: string }>;

export default function SubscriptionPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="page">
      <SubHeader title="Abbonamento" />
      <RefreshOnReturn />
      <Suspense fallback={<PageSkeleton hero rows={2} />}>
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
    { data: saved },
  ] = await Promise.all([sessionUser(supabase), supabase.from("billing").select(BILLING_COLUMNS).maybeSingle()]);
  if (!user) redirect("/login");
  const now = new Date();
  let row = saved;
  let access = withSwitch(accessOf(row, now), billingOn(process.env));
  const paying = access.kind === "active" || access.kind === "ending" || access.kind === "past_due";
  // Tornato da Stripe prima che arrivi l'avviso: si aspetta qualche secondo.
  const waiting = esito === "ok" && (access.kind === "trial" || access.kind === "expired");
  const plan = paying && row?.stripe_subscription_id ? await currentPlan(row.stripe_subscription_id) : null;
  // Si mostra lo stato di Stripe di adesso: tornando dal portale l'avviso puo' arrivare qualche secondo dopo.
  if (plan && row) {
    const live = withLive(row, plan.live);
    if (live.changed) {
      row = live.row;
      access = withSwitch(accessOf(row, now), billingOn(process.env));
      await saveLive(plan.live);
    }
  }
  const prices = plan ? await planPrices() : null;

  const errors = (
    <>
      {errore === "config" && (
        <p role="alert" className="error">
          L&apos;abbonamento non è ancora disponibile. Riprova più tardi.
        </p>
      )}
      {errore === "cambio" && (
        <p role="alert" className="error">
          Il piano si può cambiare solo con l&apos;abbonamento attivo: prima sistema la carta o riattivalo.
        </p>
      )}
      {errore === "1" && (
        <p role="alert" className="error">
          Qualcosa non è andato. Riprova.
        </p>
      )}
    </>
  );

  if (waiting)
    return (
      <section className="tile hero stack sub-hero">
        <strong className="sub-status">Attivazione in corso…</strong>
        <p className="muted">Pagamento ricevuto. Tra qualche secondo l&apos;abbonamento risulta attivo.</p>
        <AutoRefresh active everyMs={2500} />
      </section>
    );
  if (access.kind === "free" && access.beta)
    return (
      <section className="tile hero stack sub-hero">
        <span className="sub-kick">Versione di prova</span>
        <strong className="sub-status">Gratuita, tutto incluso</strong>
        <p className="muted">Stai usando Cantiere senza limiti mentre lo proviamo con i primi artigiani. Prima che diventi a pagamento ti avvisiamo con largo anticipo, e non ti verrà chiesto nulla senza la tua conferma.</p>
      </section>
    );
  if (access.kind === "free")
    return (
      <section className="tile hero stack sub-hero">
        <strong className="sub-status">Gratuito</strong>
        <p className="muted">Questo account non paga l&apos;abbonamento: hai tutto sbloccato.</p>
      </section>
    );
  if (access.kind === "trial") return <Trial access={access} now={now} errors={errors} />;
  if (access.kind === "expired") return <Expired lapsed={!!access.lapsed} errors={errors} />;
  const { data: billRow } = await supabase.from("billing_details").select("*").maybeSingle();
  const bill = billRow ? fromRow(billRow) : null;
  const billTo = bill ? [billingName(bill), bill.kind === "company" ? `P.IVA ${bill.vatNumber}` : `C.F. ${bill.taxCode}`].join(" · ") : null;
  return <Active access={access} plan={plan} prices={prices} now={now} canManage={!!row?.stripe_customer_id} resumed={esito === "riattivato"} billTo={billTo} errors={errors} />;
}

/** In prova: quanti giorni restano e cosa succede alla fine. I piani stanno nella pagina dopo. */
function Trial({ access, now, errors }: { access: Access; now: Date; errors: ReactNode }) {
  const days = trialDaysLeft(access, now) ?? 0;
  const end = access.until!;
  const warnFrom = new Date(end.getTime() - 3 * 86_400_000);
  const ring = 2 * Math.PI * 58;
  return (
    <>
      <section className="tile hero sub-ring-box">
        <span className="sub-ring">
          <svg width="136" height="136" viewBox="0 0 136 136" aria-hidden="true">
            <circle cx="68" cy="68" r="58" className="ring-bg" />
            <circle cx="68" cy="68" r="58" className="ring-fg" strokeDasharray={`${(ring * Math.min(1, days / TRIAL_DAYS)).toFixed(1)} ${ring.toFixed(1)}`} transform="rotate(-90 68 68)" />
          </svg>
          <span className="sub-ring-num">
            <b className="num">{days}</b>
            <span>{days === 1 ? "giorno" : "giorni"}</span>
          </span>
        </span>
        <h1 className="sub-title">Sei in prova gratuita</h1>
        <span className="muted">Tutto sbloccato fino al {day(end, now)}</span>
      </section>

      <ol className="tile sub-steps">
        <li className="is-done">
          <span className="step-dot" aria-hidden="true">
            <Icon name="check" size={13} />
          </span>
          <span className="row-text">
            <span className="row-title">Oggi</span>
            <span className="row-sub">Vocali con l&apos;AI e invio dei PDF, senza limiti</span>
          </span>
        </li>
        {warnFrom > now && (
          <li>
            <span className="step-dot" aria-hidden="true" />
            <span className="row-text">
              <span className="row-title">{day(warnFrom, now)}</span>
              <span className="row-sub">Te lo ricordiamo tre giorni prima della fine</span>
            </span>
          </li>
        )}
        <li>
          <span className="step-dot" aria-hidden="true" />
          <span className="row-text">
            <span className="row-title">{day(end, now)} · fine prova</span>
            <span className="row-sub">Se ti abboni parte il primo addebito. Se no, AI e invio dei PDF si mettono in pausa. I tuoi dati restano.</span>
          </span>
        </li>
      </ol>

      {errors}
      <div className="sub-foot">
        <Link href="/app/tu/abbonamento/piano" className="btn wide">
          Scegli il piano
        </Link>
        <span className="muted small-note">Abbonandoti ora non perdi i giorni di prova</span>
      </div>
    </>
  );
}

/** Prova (o abbonamento) finita: cosa resta, cosa e' in pausa, nessun addebito. */
function Expired({ lapsed, errors }: { lapsed: boolean; errors: ReactNode }) {
  return (
    <>
      <section className="sub-intro">
        <span className="sub-badge warn" aria-hidden="true">
          <Icon name="clock" size={30} />
        </span>
        <h1 className="sub-title">{lapsed ? "L'abbonamento è terminato" : "La prova gratuita è finita"}</h1>
        <p className="muted">
          {lapsed ? "Non ci sono altri addebiti." : "Non ti abbiamo addebitato nulla."} I tuoi sopralluoghi, preventivi e clienti restano qui.
        </p>
      </section>
      <section className="tile sub-checks">
        <span className="group-title">Ancora disponibile</span>
        <Check icon="check">Vedere e modificare tutto a mano</Check>
        <Check icon="check">Anteprima dei preventivi</Check>
        <Check icon="check">Clienti, listino e attività</Check>
      </section>
      <section className="tile sub-checks paused">
        <span className="group-title">In pausa fino all&apos;abbonamento</span>
        <Check icon="lock">L&apos;AI che legge i vocali</Check>
        <Check icon="lock">L&apos;invio del PDF al cliente</Check>
      </section>
      {errors}
      <div className="sub-foot">
        <Link href="/app/tu/abbonamento/piano" className="btn wide">
          Scegli il piano
        </Link>
        <Link href="/app" className="link-btn sub-skip">
          Continua senza abbonamento
        </Link>
      </div>
    </>
  );
}

/** Abbonato: piano, prossimo addebito, carta e le scorciatoie verso Stripe. */
function Active({
  access,
  plan,
  prices,
  now,
  canManage,
  resumed,
  billTo,
  errors,
}: {
  access: Access;
  plan: CurrentPlan | null;
  prices: PlanPrices | null;
  now: Date;
  canManage: boolean;
  resumed: boolean;
  billTo: string | null;
  errors: ReactNode;
}) {
  const year = plan?.interval === "year";
  const periodEnd = plan?.periodEnd ? new Date(plan.periodEnd) : null;
  const next = plan?.next ?? null;
  const state =
    access.kind === "ending" ? "Disdetto" : access.kind === "past_due" ? "Pagamento non riuscito" : plan?.trial ? "Attivo · giorni gratis" : "Attivo";
  return (
    <>
      {resumed && access.kind === "active" && (
        <p className="sub-done" role="status">
          <Icon name="check" size={16} />
          <span>
            Abbonamento riattivato.{" "}
            {access.until ? `${plan?.trial ? "Il primo addebito resta il" : "Il prossimo addebito è il"} ${day(access.until, now)}.` : ""}
          </span>
        </p>
      )}
      <section className="tile hero stack sub-hero">
        <span className="sub-kick">Il tuo piano{plan ? ` · ${year ? "annuale" : "mensile"}` : ""}</span>
        <span className={access.kind === "active" ? "set-sub-line" : "set-sub-line off"}>
          <span className="dot" aria-hidden="true" />
          {state}
        </span>
        {plan && (
          <span className="sub-price">
            <b className="num">{euro(plan.amount)}</b> {year ? "all'anno" : "al mese"}
          </span>
        )}
        <span className="sub-facts">
          <span className="sub-fact">
            <span className="muted">{access.kind === "ending" ? "Attivo fino al" : plan?.trial ? "Primo addebito" : "Prossimo addebito"}</span>
            <b>{access.until ? day(access.until, now) : "—"}</b>
          </span>
          <span className="sub-fact">
            <span className="muted">Carta</span>
            <b>{plan?.card ? `${brand(plan.card.brand)} ···· ${plan.card.last4}` : "—"}</b>
          </span>
        </span>
        {next && prices && (
          <p className="acc-text">
            Dal {day(new Date(next.from), now)}: {next.interval === "year" ? `annuale, ${euro(prices.year)} all'anno` : `mensile, ${euro(prices.month)} al mese`}.
          </p>
        )}
        {access.kind === "past_due" && <p className="warn-text">{statusText(access, now)}.</p>}
        {access.kind === "ending" && (
          <>
            <p className="muted">Dopo questa data AI e invio dei PDF vanno in pausa. Sopralluoghi, preventivi e listino restano salvati.</p>
            {canManage && <ResumeForm />}
          </>
        )}
      </section>

      {errors}
      {canManage && (
        <ul className="tile group rows">
          {access.kind === "past_due" && <PortalRow flow="card" icon="card" title="Aggiorna la carta" sub="Il pagamento non è riuscito" />}
          {plan && periodEnd && access.kind === "active" && (
            <li>
              <Link href="/app/tu/abbonamento/piano" className="row-open">
                <span className="set-ico" aria-hidden="true">
                  <Icon name="refresh" size={18} />
                </span>
                <span className="row-text">
                  <span className="row-title">Cambia piano</span>
                  <span className={next ? "row-sub acc-text" : "row-sub"}>
                    {next
                      ? `${next.interval === "year" ? "Annuale" : "Mensile"} dal ${day(new Date(next.from), now)}`
                      : year
                        ? "Annuale · passa al mensile quando vuoi"
                        : prices && prices.month * 12 > prices.year
                          ? `Mensile · passa all'annuale e risparmi ${euro(prices.month * 12 - prices.year)}`
                          : "Mensile o annuale"}
                  </span>
                </span>
                <Icon name="next" />
              </Link>
            </li>
          )}
          <li>
            <Link href="/app/tu/abbonamento/pagamenti" className="row-open">
              <span className="set-ico" aria-hidden="true">
                <Icon name="receipt" size={18} />
              </span>
              <span className="row-text">
                <span className="row-title">Pagamenti e fatture</span>
              </span>
              <Icon name="next" />
            </Link>
          </li>
          <li>
            <Link href="/app/tu/abbonamento/dati" className="row-open">
              <span className="set-ico" aria-hidden="true">
                <Icon name="doc" size={18} />
              </span>
              <span className="row-text">
                <span className="row-title">Dati di fatturazione</span>
                {billTo && <span className="row-sub">{billTo}</span>}
              </span>
              <Icon name="next" />
            </Link>
          </li>
          {access.kind !== "past_due" && <PortalRow flow="card" icon="card" title="Cambia carta" sub="Pagina sicura di Stripe" external />}
        </ul>
      )}
      {canManage && access.kind === "active" && access.until && <CancelRow until={day(access.until, now)} />}

      <section className="tile sub-checks">
        <span className="group-title">Cosa comprende</span>
        {INCLUDED.map((t) => (
          <Check key={t} icon="check">
            {t}
          </Check>
        ))}
      </section>

    </>
  );
}

function Check({ icon, children }: { icon: "check" | "lock"; children: ReactNode }) {
  return (
    <span className="sub-check">
      <Icon name={icon} size={18} />
      {children}
    </span>
  );
}

const brand = (b: string) => (b === "amex" ? "Amex" : b === "mastercard" ? "Mastercard" : b.charAt(0).toUpperCase() + b.slice(1));

async function planPrices() {
  try {
    return await loadPlanPrices(getBillingEnv());
  } catch {
    return null;
  }
}

/** Salva subito lo stato letto da Stripe; se non riesce ci pensa l'avviso. */
async function saveLive(s: SubSnapshot) {
  try {
    await saveSnapshot(createAdminClient(getBillingEnv().serviceRoleKey), s);
  } catch {
    // l'avviso di Stripe arrivera' comunque
  }
}

async function currentPlan(subscriptionId: string) {
  try {
    return await loadCurrentPlan(getBillingEnv(), subscriptionId);
  } catch {
    return null;
  }
}
