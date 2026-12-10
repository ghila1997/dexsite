import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { toGroupMode, toPriceLevel } from "@/modules/preventivo/settings";
import { DefaultsForm } from "@/modules/tu/defaults-form";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Documento PDF · Cantiere" };

export default function DocumentPage() {
  return (
    <main className="page">
      <SubHeader title="Documento PDF" />
      <Suspense fallback={<PageSkeleton hero rows={2} />}>
        <Document />
      </Suspense>
    </main>
  );
}

async function Document() {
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
      .select("default_vat_rate, default_conditions, default_included_notes, default_excluded_notes, default_price_view, default_group_mode, pdf_signature")
      .maybeSingle(),
  ]);
  if (!user) redirect("/login");
  return (
    <DefaultsForm
      ownerId={user.id}
      initial={{
        vatRate: p?.default_vat_rate ?? 22,
        groupMode: toGroupMode(p?.default_group_mode),
        priceLevel: toPriceLevel(p?.default_price_view),
        includedNotes: p?.default_included_notes ?? null,
        excludedNotes: p?.default_excluded_notes ?? null,
        conditions: p?.default_conditions ?? null,
        signature: p?.pdf_signature ?? true,
      }}
    />
  );
}
