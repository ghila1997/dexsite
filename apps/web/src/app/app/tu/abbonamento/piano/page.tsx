import { redirect } from "next/navigation";
import { Suspense } from "react";
import { annualSaving, getBillingEnv, loadPlanPrices } from "@/lib/stripe";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { Icon, type IconName } from "@/modules/aspetto/icons";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { day, trialEndForCheckout } from "@/modules/abbonamento/access";
import { euro, perMonth } from "@/modules/abbonamento/plan";
import { PlanPicker } from "@/modules/abbonamento/plan-picker";
import { loadAccess } from "@/modules/abbonamento/server";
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
  // Solo chi deve ancora abbonarsi: chi paga cambia piano da Stripe.
  if (access.kind !== "trial" && access.kind !== "expired") redirect("/app/tu/abbonamento");

  const now = new Date();
  const prices = await planPrices();
  const trialEnd = trialEndForCheckout(access, now);
  const firstCharge = trialEnd ? day(new Date(trialEnd * 1000), now) : null;

  return (
    <>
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
        month={prices ? { price: euro(prices.month) } : null}
        year={prices ? { price: euro(prices.year), perMonth: euro(perMonth(prices.year)), saving: annualSaving(prices) } : null}
      />
    </>
  );
}

async function planPrices() {
  try {
    return await loadPlanPrices(getBillingEnv());
  } catch {
    return null;
  }
}
