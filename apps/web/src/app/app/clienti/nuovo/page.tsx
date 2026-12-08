import { BackButton } from "@/modules/aspetto/back-button";
import { Suspense } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { NewClientForm } from "@/modules/clients/new-client-form";
import { parseHint } from "@/modules/stato/hint";

export const metadata = { title: "Nuovo cliente · Cantiere" };

type Search = Promise<{ assegna?: string; sopralluogo?: string }>;

export default function NewClientPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="page">
      <header className="topbar">
        <BackButton fallback="/app/clienti" />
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

/** Con ?sopralluogo=1 (dal + della Home): salvato il cliente si apre un sopralluogo scritto. Con ?assegna=<sopralluogo>: il cliente creato va a quel sopralluogo, e nome e indirizzo detti nel vocale sono gia' scritti. */
async function Form({ searchParams }: { searchParams: Search }) {
  const { assegna, sopralluogo } = await searchParams;
  if (!assegna || !z.uuid().safeParse(assegna).success) return <NewClientForm startInspection={sopralluogo === "1"} />;
  const supabase = await createClient();
  const { data } = await supabase.from("inspections").select("id, client_id, client_hint, address").eq("id", assegna).maybeSingle();
  if (!data) return <NewClientForm />;
  // Nome e indirizzo detti nel vocale solo se non e' ancora assegnato (altrimenti si sta cambiando cliente).
  const hint = data.client_id ? null : parseHint(data.client_hint);
  // Il posto gia' salvato sul sopralluogo resta: il cliente prende come suo indirizzo quello, se non ne scrive un altro.
  const address = data.address ?? hint?.address ?? null;
  return <NewClientForm assignTo={data.id} keepAddress={!!data.address} defaults={{ name: hint?.name ?? null, address }} />;
}
