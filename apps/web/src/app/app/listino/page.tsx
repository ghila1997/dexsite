import { redirect } from "next/navigation";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { ProfileButton } from "@/modules/aspetto/profile-button";
import { TrialBannerLoader } from "@/modules/abbonamento/trial-banner";
import { Suspense } from "react";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { rowToCatalogEntry } from "@/modules/documento/server";
import { CatalogEditor } from "@/modules/listino/catalog-editor";

export const metadata = { title: "Listino · Cantiere" };

export default function ListinoPage() {
  return (
    <main className="page">
      <header className="page-head row">
        <h1>Listino</h1>
        <ProfileButton />
      </header>
      <Suspense fallback={null}>
        <TrialBannerLoader />
      </Suspense>
      <Suspense fallback={<PageSkeleton hero />}>
        <ListinoContent />
      </Suspense>
      <BottomNav active="listino" />
    </main>
  );
}

async function ListinoContent() {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: rows },
    { data: profile },
  ] = await Promise.all([
    sessionUser(supabase),
    supabase.from("catalog_items").select("*").order("name"),
    supabase.from("profiles").select("hourly_rate, daily_rate").maybeSingle(),
  ]);
  if (!user) redirect("/login");

  return (
    <CatalogEditor
      entries={(rows ?? []).map(rowToCatalogEntry)}
      rates={{ hourlyRate: profile?.hourly_rate ?? null, dailyRate: profile?.daily_rate ?? null }}
    />
  );
}
