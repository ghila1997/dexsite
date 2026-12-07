import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { z } from "zod";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { InspectionControls } from "@/modules/audio/inspection-controls";
import { AutoRefresh } from "@/modules/documento/auto-refresh";
import { DocumentView } from "@/modules/documento/document-view";
import { NoteStatus } from "@/modules/documento/note-status";
import { rowToCatalogEntry, rowToDocItem } from "@/modules/documento/server";
import { buildClientQuote, internalTotals, pricingOf } from "@/modules/preventivo/build";
import { InternalTotalsCard } from "@/modules/preventivo/internal-totals-card";
import { settingsFor } from "@/modules/preventivo/settings";
import { Icon } from "@/modules/aspetto/icons";
import { AssignBox } from "@/modules/stato/assign-box";
import { ClosedBanner, InspectionMenu } from "@/modules/stato/inspection-menu";
import { VoiceNoteDelete } from "@/modules/stato/voice-note-delete";
import { matchHint, parseHint } from "@/modules/stato/hint";

export const metadata = { title: "Sopralluogo · Cantiere" };

export default function InspectionPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="page with-dock">
      <Suspense fallback={<PageSkeleton hero />}>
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
  // Tutto in parallelo: ogni attesa in fila e' un viaggio in piu' fino al database.
  const [
    {
      data: { user },
    },
    { data: inspection },
    { data: notes },
    { data: itemRows },
    { data: catalogRows },
    { data: profile },
    { data: quoteRow },
  ] = await Promise.all([
    sessionUser(supabase),
    supabase.from("inspections").select("id, status, started_at, closed_at, client_hint, sites(address, clients(id, name))").eq("id", id).maybeSingle(),
    supabase
      .from("voice_notes")
      .select("id, storage_path, duration_ms, created_at, status, error, transcript")
      .eq("inspection_id", id)
      .order("created_at", { ascending: true }),
    supabase.from("inspection_items").select("*").eq("inspection_id", id).order("sort_order", { ascending: true }),
    supabase.from("catalog_items").select("*").order("name"),
    supabase.from("profiles").select("hourly_cost, hourly_rate, daily_rate, default_vat_rate").maybeSingle(),
    supabase.from("quotes").select("*").eq("inspection_id", id).maybeSingle(),
  ]);
  if (!user) redirect("/login");
  if (!inspection) notFound();
  const items = (itemRows ?? []).map(rowToDocItem);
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
  // Nato dal microfono e non ancora assegnato: proposta dal vocale, decisa dal codice (mai assegnata da sola).
  let suggestion = null;
  if (!site) {
    const hint = parseHint(inspection.client_hint);
    if (hint) {
      const { data: siteRows } = await supabase.from("sites").select("id, address, clients(id, name)");
      suggestion = matchHint(
        hint,
        (siteRows ?? []).flatMap((r) => (r.clients ? [{ id: r.id, address: r.address, clientId: r.clients.id, clientName: r.clients.name }] : [])),
      );
    }
  }
  const quoteHref = `/app/sopralluoghi/${inspection.id}/preventivo`;
  const working = (notes ?? []).filter((n) => n.status !== "done");
  const indexOf = new Map((notes ?? []).map((n, i) => [n.id, i + 1]));
  const tasksOpen = items.filter((i) => i.zone === "tasks" && !i.done).length;
  const closed = inspection.status === "closed";
  const quoteSent = !!quoteRow && quoteRow.status !== "draft";
  const backHref = client ? `/app/clienti/${client.id}` : "/app";

  return (
    <>
      <header className="topbar">
        <Link href={backHref} className="cb" aria-label={`Indietro: ${client?.name ?? "Home"}`}>
          <Icon name="back" />
        </Link>
        <div className="ttl">
          {site ? (client?.name ?? "Sopralluogo") : "Da assegnare"}
          <small>
            {site ? `${site.address} · ` : ""}
            {new Date(inspection.started_at).toLocaleDateString("it-IT")} ·{" "}
            {inspection.status === "open" ? "aperto" : "chiuso"}
          </small>
        </div>
        <InspectionMenu
          inspectionId={inspection.id}
          closed={closed}
          assigned={!!site}
          quoteSent={quoteSent}
          clientName={client?.name ?? null}
          backHref={backHref}
        />
      </header>

      {closed && <ClosedBanner inspectionId={inspection.id} closedAt={inspection.closed_at} quoteSent={quoteSent} clientName={client?.name ?? null} />}
      {!site && <AssignBox inspectionId={inspection.id} suggestion={suggestion} waiting={processing} />}

      <InternalTotalsCard
        totals={totals}
        warnings={quote.warnings}
        stats={[
          { label: "voci", value: items.filter((i) => i.zone === "items" && !i.excluded).length },
          { label: "attività aperte", value: tasksOpen, warn: tasksOpen > 0 },
          { label: "vocali", value: notes?.length ?? 0 },
        ]}
      />

      {working.length > 0 && (
        <section className="tile" aria-label="Vocali in elaborazione">
          {working.map((n) => (
            <div key={n.id} className="live">
              <span className="cb acc">
                <Icon name="mic" />
              </span>
              <span className="live-t">
                <b>Vocale {indexOf.get(n.id)}</b>
                <NoteStatus id={n.id} status={n.status} error={n.error} />
              </span>
            </div>
          ))}
        </section>
      )}

      <AutoRefresh active={processing} />
      <DocumentView
        inspectionId={inspection.id}
        items={items}
        catalog={catalog}
        pricing={pricingOf(settings)}
        notesCount={notes?.length ?? 0}
        notes={
          !notes || notes.length === 0 ? (
            <p className="muted empty">Nessun vocale ancora. Tocca &quot;Registra vocale&quot; qui sotto.</p>
          ) : (
            <ol className="tile group rows">
              {notes.map((n, i) => {
                const url = urlByPath.get(n.storage_path);
                return (
                  <li key={n.id} className="row-item stack-sm">
                    <span className="note-head">
                      <span className="row-title">
                        Vocale {i + 1}{" "}
                        <span className="muted">
                          · {formatDuration(n.duration_ms)} ·{" "}
                          {new Date(n.created_at).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </span>
                      {/* Mentre l'AI lo sta elaborando non si elimina: lo farebbe a meta'. */}
                      {(n.status === "done" || n.status === "error") && <VoiceNoteDelete noteId={n.id} label={`Vocale ${i + 1}`} />}
                    </span>
                    {url ? <audio controls preload="none" src={url} /> : <span className="error">File non disponibile</span>}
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
          )
        }
      />

      <InspectionControls
        ownerId={user.id}
        inspectionId={inspection.id}
        status={inspection.status as "open" | "closed"}
        quoteHref={quoteHref}
        assigned={!!site}
      />
    </>
  );
}
