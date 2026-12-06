import { redirect } from "next/navigation";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { rowToCatalogEntry } from "@/modules/documento/server";
import { CatalogEditor } from "@/modules/listino/catalog-editor";
import { LaborRatesForm } from "@/modules/listino/labor-rates-form";

export const metadata = { title: "Listino · Cantiere" };

export default function ListinoPage() {
  return (
    <main className="page">
      <header className="page-head">
        <h1>Listino</h1>
      </header>
      <Suspense fallback={<p className="muted">Caricamento…</p>}>
        <ListinoContent />
      </Suspense>
      <BottomNav active="listino" />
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
    supabase.from("profiles").select("hourly_cost, hourly_rate, daily_rate").maybeSingle(),
  ]);

  return (
    <>
      <LaborRatesForm
        ownerId={user.id}
        initial={{ hourlyRate: profile?.hourly_rate ?? null, dailyRate: profile?.daily_rate ?? null, cost: profile?.hourly_cost ?? null }}
      />
      <CatalogEditor entries={(rows ?? []).map(rowToCatalogEntry)} />
    </>
  );
}
