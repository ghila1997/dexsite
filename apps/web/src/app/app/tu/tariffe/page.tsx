import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { LaborRatesForm } from "@/modules/listino/labor-rates-form";
import { toRounding } from "@/modules/prezzi/pricing";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Tariffe e ricarichi · Cantiere" };

export default function RatesPage() {
  return (
    <main className="page">
      <SubHeader title="Tariffe e ricarichi" />
      <Suspense fallback={<PageSkeleton hero rows={2} />}>
        <Rates />
      </Suspense>
    </main>
  );
}

async function Rates() {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: p },
  ] = await Promise.all([
    sessionUser(supabase),
    supabase.from("profiles").select("hourly_cost, hourly_rate, daily_rate, default_markup, price_rounding").maybeSingle(),
  ]);
  if (!user) redirect("/login");
  return (
    <LaborRatesForm
      ownerId={user.id}
      initial={{
        hourlyRate: p?.hourly_rate ?? null,
        dailyRate: p?.daily_rate ?? null,
        cost: p?.hourly_cost ?? null,
        markup: p?.default_markup ?? null,
        rounding: toRounding(p?.price_rounding),
      }}
    />
  );
}
