import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { rowToCatalogEntry } from "@/modules/documento/server";
import { CatalogEditor } from "@/modules/listino/catalog-editor";
import { HourlyCostForm } from "@/modules/listino/hourly-cost-form";
import { toLaborUnit } from "@/modules/prezzi/pricing";

export const metadata = { title: "Listino · Cantiere" };

export default function ListinoPage() {
  return (
    <main className="page">
      <Link href="/app" className="back">
        ← Indietro
      </Link>
      <h1>Listino</h1>
      <Suspense fallback={<p>Caricamento…</p>}>
        <ListinoContent />
      </Suspense>
    </main>
  );
}

async function ListinoContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: rows }, { data: profile }] = await Promise.all([
    supabase.from("catalog_items").select("*").order("name"),
    supabase.from("profiles").select("hourly_cost, hourly_rate, labor_unit").maybeSingle(),
  ]);

  return (
    <>
      <HourlyCostForm
        ownerId={user.id}
        initial={{ rate: profile?.hourly_rate ?? null, unit: toLaborUnit(profile?.labor_unit), cost: profile?.hourly_cost ?? null }}
      />
      <CatalogEditor entries={(rows ?? []).map(rowToCatalogEntry)} />
    </>
  );
}
