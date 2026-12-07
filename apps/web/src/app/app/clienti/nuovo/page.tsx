import Link from "next/link";
import { Suspense } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { Icon } from "@/modules/aspetto/icons";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { NewClientForm } from "@/modules/clients/new-client-form";
import { parseHint } from "@/modules/stato/hint";

export const metadata = { title: "Nuovo cliente · Cantiere" };

type Search = Promise<{ assegna?: string }>;

export default function NewClientPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="page">
      <header className="topbar">
        <Link href="/app/clienti" className="cb" aria-label="Indietro: Clienti">
          <Icon name="back" />
        </Link>
        <div className="ttl">Nuovo cliente</div>
        <span className="cb-space" />
      </header>
      <div className="tile">
        <Suspense fallback={<PageSkeleton rows={3} />}>
          <Form searchParams={searchParams} />
        </Suspense>
      </div>
      <BottomNav active="clienti" />
    </main>
  );
}

/** Con ?assegna=<sopralluogo>: il cantiere creato va a quel sopralluogo, e nome e indirizzo detti nel vocale sono gia' scritti. */
async function Form({ searchParams }: { searchParams: Search }) {
  const { assegna } = await searchParams;
  if (!assegna || !z.uuid().safeParse(assegna).success) return <NewClientForm />;
  const supabase = await createClient();
  const { data } = await supabase.from("inspections").select("id, site_id, client_hint").eq("id", assegna).maybeSingle();
  if (!data) return <NewClientForm />;
  // Nome e indirizzo detti nel vocale solo se non e' ancora assegnato (altrimenti si sta cambiando cliente).
  const hint = data.site_id ? null : parseHint(data.client_hint);
  return <NewClientForm assignTo={data.id} defaults={{ name: hint?.name ?? null, address: hint?.address ?? null }} />;
}
