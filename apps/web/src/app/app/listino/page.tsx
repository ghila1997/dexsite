import Link from "next/link";
import { redirect } from "next/navigation";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { Suspense } from "react";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { rowToCatalogEntry } from "@/modules/documento/server";
import { CatalogEditor } from "@/modules/listino/catalog-editor";

export const metadata = { title: "Listino · Cantiere" };

export default function ListinoPage() {
  return (
    <main className="page">
      <header className="page-head">
        <h1>Listino</h1>
      </header>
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
  ] = await Promise.all([
    sessionUser(supabase),
    supabase.from("catalog_items").select("*").order("name"),
  ]);
  if (!user) redirect("/login");

  return (
    <>
      <p className="muted">
        Le tariffe di manodopera ora sono in <Link href="/app/tu/prezzi">Tu › Prezzi</Link>.
      </p>
      <CatalogEditor entries={(rows ?? []).map(rowToCatalogEntry)} />
    </>
  );
}
