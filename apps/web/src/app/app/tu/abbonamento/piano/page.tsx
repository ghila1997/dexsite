import { redirect } from "next/navigation";
import { Suspense } from "react";
import { annualSaving, getBillingEnv, loadCurrentPlan, loadPlanPrices, type PlanPrices } from "@/lib/stripe";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { Icon, type IconName } from "@/modules/aspetto/icons";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { day, trialEndForCheckout } from "@/modules/abbonamento/access";
import { euro, perMonth } from "@/modules/abbonamento/plan";
import { PlanChange, PlanPicker } from "@/modules/abbonamento/plan-picker";
import { loadAccess } from "@/modules/abbonamento/server";
import { FlowSteps } from "@/modules/abbonamento/flow-steps";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Scegli il piano · Cantiere" };

export default function PlanPage() {
  return (
    <main className="page">
      <SubHeader title="" />
      <Suspense fallback={<PageSkeleton hero rows={2} />}>
        <Plan />
      </Suspense>
    </main>
  );
}

const PERKS: { icon: IconName; text: string }[] = [
  { icon: "mic", text: "Vocali letti dall'AI, senza limiti" },
  { icon: "share", text: "Preventivi in PDF da inviare al cliente" },
  { icon: "chart", text: "Listino, attività e statistiche" },
];

async function Plan() {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    access,
  ] = await Promise.all([sessionUser(supabase), loadAccess(supabase)]);
  if (!user) redirect("/login");
  // Gia' abbonato: la stessa scelta diventa «Cambia piano» (solo con l'abbonamento attivo, anche in prova su Stripe).
  if (access.kind === "active") return <Change supabase={supabase} />;
  if (access.kind !== "trial" && access.kind !== "expired") redirect("/app/tu/abbonamento");

  const now = new Date();
  const [prices, { data: details }] = await Promise.all([planPrices(), supabase.from("billing_details").select("owner_id").maybeSingle()]);
  const trialEnd = trialEndForCheckout(access, now);
  const firstCharge = trialEnd ? day(new Date(trialEnd * 1000), now) : null;

  return (
    <>
      <FlowSteps step={1} />
      <section className="sub-intro">
        <h1 className="sub-title big">Il preventivo parte dal cantiere</h1>
        <p className="muted">Un solo piano, tutto compreso. Scegli solo ogni quanto pagare.</p>
      </section>
      <ul className="sub-perks">
        {PERKS.map((p) => (
          <li key={p.text}>
            <span className="perk-ico" aria-hidden="true">
              <Icon name={p.icon} size={18} />
            </span>
            {p.text}
          </li>
        ))}
      </ul>
      <PlanPicker
        firstCharge={firstCharge}
        hasDetails={!!details}
        month={prices ? { price: euro(prices.month) } : null}
        year={prices ? { price: euro(prices.year), perMonth: euro(perMonth(prices.year)), saving: annualSaving(prices) } : null}
      />
    </>
  );
}

async function Change({ supabase }: { supabase: Awaited<ReturnType<typeof createClient>> }) {
  const { data: row } = await supabase.from("billing").select("stripe_subscription_id").maybeSingle();
  const env = billingEnv();
  const [plan, prices] = await Promise.all([
    env && row?.stripe_subscription_id ? loadCurrentPlan(env, row.stripe_subscription_id) : null,
    planPrices(),
  ]);
  if (!plan?.periodEnd) redirect("/app/tu/abbonamento");
  const now = new Date();
  return (
    <>
      <section className="sub-intro">
        <h1 className="sub-title big">Ogni quanto vuoi pagare?</h1>
        <p className="muted">
          {plan.next
            ? `Hai già prenotato il passaggio al ${plan.next.interval === "year" ? "piano annuale" : "piano mensile"}. Se cambi idea, annullalo: resti sul piano di adesso.`
            : "Un solo piano, tutto compreso. Cambi solo ogni quanto paghi: il periodo in corso lo finisci, poi parte quello nuovo."}
        </p>
      </section>
      <PlanChange
        current={plan.interval}
        when={day(new Date(plan.periodEnd), now)}
        trial={plan.trial}
        pending={plan.next !== null}
        month={prices ? { price: euro(prices.month) } : null}
        year={prices ? { price: euro(prices.year), perMonth: euro(perMonth(prices.year)), saving: annualSaving(prices) } : null}
        yearSaving={yearSaving(prices)}
      />
    </>
  );
}

/** Quanto si risparmia in un anno con l'annuale rispetto a dodici mesi ("70 €"); null se non conviene. */
function yearSaving(p: PlanPrices | null): string | null {
  return p && p.month * 12 > p.year ? euro(p.month * 12 - p.year) : null;
}

function billingEnv() {
  try {
    return getBillingEnv();
  } catch {
    return null;
  }
}

async function planPrices() {
  try {
    return await loadPlanPrices(getBillingEnv());
  } catch {
    return null;
  }
}
