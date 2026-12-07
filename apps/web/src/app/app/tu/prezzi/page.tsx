import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { LaborRatesForm } from "@/modules/listino/labor-rates-form";
import { toPriceView } from "@/modules/preventivo/settings";
import { toRounding } from "@/modules/prezzi/pricing";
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
    supabase
      .from("profiles")
      .select(
        "hourly_cost, hourly_rate, daily_rate, default_markup, price_rounding, default_vat_rate, default_conditions, default_included_notes, default_excluded_notes, default_price_view, pdf_signature",
      )
      .maybeSingle(),
  ]);
  if (!user) redirect("/login");
  return (
    <>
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
      <DefaultsForm
        ownerId={user.id}
        initial={{
          vatRate: p?.default_vat_rate ?? 22,
          priceView: toPriceView(p?.default_price_view),
          includedNotes: p?.default_included_notes ?? null,
          excludedNotes: p?.default_excluded_notes ?? null,
          conditions: p?.default_conditions ?? null,
          signature: p?.pdf_signature ?? true,
        }}
      />
    </>
  );
}
