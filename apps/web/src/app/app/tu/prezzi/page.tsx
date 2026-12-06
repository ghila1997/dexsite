import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { LaborRatesForm } from "@/modules/listino/labor-rates-form";
import { DefaultsForm } from "@/modules/tu/defaults-form";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Prezzi · Cantiere" };

export default function PricesPage() {
  return (
    <main className="page">
      <SubHeader title="Prezzi" />
      <Suspense fallback={<PageSkeleton hero rows={2} />}>
        <Prices />
      </Suspense>
    </main>
  );
}

async function Prices() {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: p },
  ] = await Promise.all([
    sessionUser(supabase),
    supabase.from("profiles").select("hourly_cost, hourly_rate, daily_rate, default_vat_rate, default_conditions").maybeSingle(),
  ]);
  if (!user) redirect("/login");
  return (
    <>
      <LaborRatesForm ownerId={user.id} initial={{ hourlyRate: p?.hourly_rate ?? null, dailyRate: p?.daily_rate ?? null, cost: p?.hourly_cost ?? null }} />
      <DefaultsForm ownerId={user.id} vatRate={p?.default_vat_rate ?? 22} conditions={p?.default_conditions ?? null} />
    </>
  );
}
