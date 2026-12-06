import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { InspectionControls } from "@/modules/audio/inspection-controls";
import { AutoRefresh } from "@/modules/documento/auto-refresh";
import { DocumentView } from "@/modules/documento/document-view";
import { NoteStatus } from "@/modules/documento/note-status";
import { rowToCatalogEntry, rowToDocItem } from "@/modules/documento/server";
import { buildClientQuote, internalTotals, pricingOf } from "@/modules/preventivo/build";
import { InternalTotalsCard } from "@/modules/preventivo/internal-totals-card";
import { settingsFor } from "@/modules/preventivo/settings";

export const metadata = { title: "Sopralluogo · Cantiere" };

export default function InspectionPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="page">
      <Suspense fallback={<p>Caricamento…</p>}>
        <InspectionDetail params={params} />
      </Suspense>
    </main>
  );
}

function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

async function InspectionDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: inspection } = await supabase
    .from("inspections")
    .select("id, status, started_at, sites(address, clients(id, name))")
    .eq("id", id)
    .maybeSingle();
  if (!inspection) notFound();

  const { data: notes } = await supabase
    .from("voice_notes")
    .select("id, storage_path, duration_ms, created_at, status, error, transcript")
    .eq("inspection_id", id)
    .order("created_at", { ascending: true });

  const { data: itemRows } = await supabase
    .from("inspection_items")
    .select("*")
    .eq("inspection_id", id)
    .order("sort_order", { ascending: true });
  const items = (itemRows ?? []).map(rowToDocItem);

  const [{ data: catalogRows }, { data: profile }, { data: quoteRow }] = await Promise.all([
    supabase.from("catalog_items").select("*").order("name"),
    supabase.from("profiles").select("hourly_cost, hourly_rate, daily_rate, default_vat_rate").maybeSingle(),
    supabase.from("quotes").select("*").eq("inspection_id", id).maybeSingle(),
  ]);
  // Stessi conti del preventivo (anche prima che nasca): stesso totale nella scheda e nel preventivo.
  const settings = settingsFor(quoteRow, profile);
  const quote = buildClientQuote(items, settings);
  const totals = internalTotals(items, quote, profile?.hourly_cost ?? null);
  const catalog = (catalogRows ?? []).map(rowToCatalogEntry);
  const processing = (notes ?? []).some((n) => ["pending", "transcribing", "extracting"].includes(n.status));

  // Link firmati a scadenza breve: il bucket e' privato.
  const paths = (notes ?? []).map((n) => n.storage_path);
  const { data: signed } = paths.length
    ? await supabase.storage.from("audio").createSignedUrls(paths, 600)
    : { data: [] };
  const urlByPath = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));

  const site = inspection.sites;
  const client = site?.clients;

  return (
    <>
      <Link href={client ? `/app/clienti/${client.id}` : "/app/clienti"} className="back">
        ← {client?.name ?? "Clienti"}
      </Link>
      <h1>Sopralluogo</h1>
      <p className="muted">
        {site?.address} · {new Date(inspection.started_at).toLocaleDateString("it-IT")} ·{" "}
        {inspection.status === "open" ? "aperto" : "chiuso"}
      </p>

      <InspectionControls ownerId={user.id} inspectionId={inspection.id} status={inspection.status as "open" | "closed"} />

      <Link href={`/app/sopralluoghi/${inspection.id}/preventivo`} className="button">
        Preventivo →
      </Link>

      <AutoRefresh active={processing} />
      <DocumentView
        inspectionId={inspection.id}
        items={items}
        catalog={catalog}
        pricing={pricingOf(settings)}
        totals={<InternalTotalsCard totals={totals} warnings={quote.warnings} />}
      />

      <h2>Vocali ({notes?.length ?? 0})</h2>
      {!notes || notes.length === 0 ? (
        <p className="muted">Nessun vocale ancora.</p>
      ) : (
        <ol className="list">
          {notes.map((n, i) => {
            const url = urlByPath.get(n.storage_path);
            return (
              <li key={n.id} className="card stack">
                <span>
                  Vocale {i + 1} · {formatDuration(n.duration_ms)} ·{" "}
                  {new Date(n.created_at).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}
                </span>
                {url ? <audio controls preload="none" src={url} /> : <span className="error">File non disponibile</span>}
                <NoteStatus id={n.id} status={n.status} error={n.error} />
                {n.transcript && (
                  <details>
                    <summary>Trascrizione</summary>
                    <p className="muted">{n.transcript}</p>
                  </details>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
