import { BackButton } from "@/modules/aspetto/back-button";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { z } from "zod";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { InspectionControls } from "@/modules/audio/inspection-controls";
import { AutoRefresh } from "@/modules/documento/auto-refresh";
import { DocumentView } from "@/modules/documento/document-view";
import { PhotosProvider } from "@/modules/foto/photos";
import { NoteStatus } from "@/modules/documento/note-status";
import { rowToCatalogEntry, rowToDocItem } from "@/modules/documento/server";
import { ALL_KEY, buildClientQuote, internalTotals, lineNumbers, pricingOf } from "@/modules/preventivo/build";
import { InternalTotalsCard } from "@/modules/preventivo/internal-totals-card";
import { ensureQuote, PROFILE_QUOTE_DEFAULTS } from "@/modules/preventivo/ensure";
import { HeroWarnings } from "@/modules/preventivo/quote-warnings";
import { RepriceNotice } from "@/modules/preventivo/reprice";
import { currentPricingPatch, PROFILE_PRICING, pricingChanged, rowToSettings } from "@/modules/preventivo/settings";
import { countWarnings, sendBlockers } from "@/modules/preventivo/summary";
import { buildPdfData, changedSince, formatQuoteNumber, parseSnapshot, toPdfClient } from "@/modules/invio/data";
import { SentInfo } from "@/modules/invio/sent-info";
import { StatusPop } from "@/modules/stato/status-pop";
import { toLostReason, toStatus } from "@/modules/stato/status";
import { Icon } from "@/modules/aspetto/icons";
import { TodoBox } from "@/modules/stato/todo-box";
import { todoState } from "@/modules/stato/todo";
import { LockedNotice } from "@/modules/stato/locked-notice";
import { InspectionMenu } from "@/modules/stato/inspection-menu";
import { VoiceNoteDelete } from "@/modules/stato/voice-note-delete";
import { matchHint, parseHint } from "@/modules/stato/hint";
import { toPickClients } from "@/modules/stato/pick";
import { coordsOf, mapsUrl } from "@/modules/stato/location";
import { jobTitle, provisionalTitle } from "@/modules/stato/title";
import { TitleEdit } from "@/modules/stato/title-edit";
import { missingBusinessData } from "@/modules/invio/data";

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
    { data: existingQuote },
    { data: photoRows },
  ] = await Promise.all([
    sessionUser(supabase),
    supabase.from("inspections").select("id, client_id, address, lat, lng, location_accuracy, status, started_at, closed_at, client_hint, title, clients(id, name, address, tax_code, vat_number)").eq("id", id).maybeSingle(),
    supabase
      .from("voice_notes")
      .select("id, storage_path, duration_ms, created_at, status, error, transcript")
      .eq("inspection_id", id)
      .order("created_at", { ascending: true }),
    supabase.from("inspection_items").select("*").eq("inspection_id", id).order("sort_order", { ascending: true }),
    supabase.from("catalog_items").select("*").order("name"),
    supabase.from("profiles").select(`${PROFILE_PRICING}, ${PROFILE_QUOTE_DEFAULTS}, business_name, address, vat_number, phone`).maybeSingle(),
    supabase.from("quotes").select("*").eq("inspection_id", id).maybeSingle(),
    supabase.from("inspection_photos").select("id, item_id, storage_path, created_at").eq("inspection_id", id).order("created_at", { ascending: true }),
  ]);
  if (!user) redirect("/login");
  if (!inspection) notFound();
  const items = (itemRows ?? []).map(rowToDocItem);
  // Il preventivo sta in questa scheda: nasce alla prima apertura.
  const quoteRow = await ensureQuote(supabase, id, existingQuote, profile);
  if (!quoteRow) throw new Error("Preventivo non disponibile");
  const settings = rowToSettings(quoteRow, profile);
  const quote = buildClientQuote(items, settings);
  const totals = internalTotals(items, quote, profile?.hourly_cost ?? null);
  const catalog = (catalogRows ?? []).map(rowToCatalogEntry);
  const processing = (notes ?? []).some((n) => ["pending", "transcribing", "extracting"].includes(n.status));

  // Link firmati a scadenza breve: il bucket e' privato.
  const paths = (notes ?? []).map((n) => n.storage_path);
  const photoPaths = (photoRows ?? []).map((p) => p.storage_path);
  const [{ data: signed }, { data: signedPhotos }] = await Promise.all([
    paths.length ? supabase.storage.from("audio").createSignedUrls(paths, 600) : Promise.resolve({ data: [] }),
    // Le foto restano aperte a lungo sullo schermo: link di un'ora.
    photoPaths.length ? supabase.storage.from("photos").createSignedUrls(photoPaths, 3600) : Promise.resolve({ data: [] }),
  ]);
  const urlByPath = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  const photoUrl = new Map((signedPhotos ?? []).map((s) => [s.path, s.signedUrl]));
  const photos = (photoRows ?? []).flatMap((p) => {
    const url = photoUrl.get(p.storage_path);
    return url ? [{ id: p.id, itemId: p.item_id, url, path: p.storage_path, pending: false, createdAt: Date.parse(p.created_at) }] : [];
  });

  const client = inspection.clients;
  // Nato dal microfono e non ancora assegnato: il cliente detto nel vocale, confrontato dal codice, resta una proposta.
  // (Con un cliente unico l'elaborazione lo assegna da sola, senza avvisi: si corregge da «⋯» › Cambia cliente.)
  let suggestion = null;
  const hint = parseHint(inspection.client_hint);
  if (hint && !client) {
    const { data: clientRows } = await supabase.from("clients").select("id, name, address, created_at, inspections(address, started_at)");
    suggestion = matchHint(hint, toPickClients(clientRows ?? []));
  }
  const todo = todoState({
    hasClient: !!client,
    address: inspection.address,
    closed: inspection.status === "closed",
    processing,
    noteError: (notes ?? []).some((n) => n.status === "error"),
    hint,
    suggestion,
  });
  const working = (notes ?? []).filter((n) => n.status !== "done");
  const indexOf = new Map((notes ?? []).map((n, i) => [n.id, i + 1]));
  const closed = inspection.status === "closed";
  const quoteSent = quoteRow.status !== "draft";
  const sent = parseSnapshot(quoteRow.sent_snapshot);
  // Confronto con quello inviato: contano solo i contenuti per il cliente (data e numero no).
  const changed = changedSince(
    buildPdfData({ quote, settings, business: null, client: toPdfClient(client), workAddress: inspection.address, number: null, now: new Date() }),
    sent,
  );
  // Le stanze come sarebbero "Per stanza", anche se ora il preventivo non e' diviso cosi'.
  // I gruppi delle due divisioni con la loro scelta di prezzo (senza "solo totale finale", che vale per tutti).
  const perGroup = { ...settings, groupSettings: { ...settings.groupSettings, [ALL_KEY]: { totalOnly: false } } };
  const rooms = buildClientQuote(items, { ...perGroup, groupMode: "room" }).groups.map((g) => ({ key: g.key, label: g.label ?? "", totalOnly: g.totalOnly }));
  const kinds = buildClientQuote(items, { ...perGroup, groupMode: "kind" }).groups.map((g) => ({ key: g.key, label: g.label ?? "", totalOnly: g.totalOnly }));
  const mapHref = mapsUrl(inspection);
  const backHref = client ? `/app/clienti/${client.id}` : "/app";
  const job = jobTitle(inspection.title, provisionalTitle(items, quote));

  return (
    <>
      <header className="topbar job-bar">
        <BackButton fallback={backHref} />
        {/* data-guide: la guida dice che cliente e indirizzo li ha presi dal vocale (niente da completare). */}
        <div className="ttl" data-guide={client && inspection.address ? "heard" : undefined}>
          <span>{client ? client.name : "Da assegnare"}</span>
          <TitleEdit key={job.text ?? ""} inspectionId={inspection.id} title={job.text} provisional={job.provisional} />
          <small>
            {mapHref && (
              <>
                <a className="map-link" href={mapHref} target="_blank" rel="noopener noreferrer">
                  {inspection.address ?? "Posizione"}
                </a>
                {" · "}
              </>
            )}
            {new Date(inspection.started_at).toLocaleDateString("it-IT", { day: "numeric", month: "short" })}
            {closed ? " · bloccato" : ""}
          </small>
        </div>
        <InspectionMenu
          inspectionId={inspection.id}
          closed={closed}
          clientId={client?.id ?? null}
          address={inspection.address}
          coords={coordsOf(inspection)}
          quoteSent={quoteSent}
          clientName={client?.name ?? null}
          backHref={backHref}
        />
      </header>

      {todo && <TodoBox inspectionId={inspection.id} state={todo} address={inspection.address} coords={coordsOf(inspection)} />}

      <InternalTotalsCard
        totals={totals}
        quote={quote}
        clientName={client?.name ?? null}
        quoteId={quoteRow.id}
        locked={closed}
        aside={<StatusPop quoteId={quoteRow.id} status={toStatus(quoteRow.status)} lostReason={toLostReason(quoteRow.lost_reason)} />}
      >
        {sent && quoteRow.sent_at && (
          <SentInfo quoteId={quoteRow.id} number={formatQuoteNumber(quoteRow.number_year, quoteRow.number)} sentAt={quoteRow.sent_at} changed={changed} />
        )}
        {!closed && quoteRow.status === "sent" && pricingChanged(quoteRow, profile) && <RepriceNotice quoteId={quoteRow.id} patch={currentPricingPatch(profile)} />}
        <HeroWarnings inspectionId={inspection.id} warnings={quote.warnings} startOpen={closed} />
      </InternalTotalsCard>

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
      {/* Per la guida al primo accesso: i vocali sono finiti di elaborare (anche senza voci). */}
      {!processing && (notes ?? []).length > 0 && <span hidden data-guide="notes-idle" data-count={(notes ?? []).length} />}
      <PhotosProvider
        inspectionId={inspection.id}
        ownerId={user.id}
        initial={photos}
        canAdd={!closed}
        voci={items.filter((i) => i.zone === "items").map((i) => ({ id: i.id, title: i.title }))}
      >
      <DocumentView
        inspectionId={inspection.id}
        items={items}
        catalog={catalog}
        pricing={pricingOf(settings)}
        numbers={lineNumbers(quote)}
        locked={closed}
        lockedNotice={<LockedNotice inspectionId={inspection.id} quoteSent={quoteSent} clientName={client?.name ?? null} />}
        notesCount={notes?.length ?? 0}
        notes={
          !notes || notes.length === 0 ? (
            <p className="muted empty">Nessun vocale.</p>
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
                      {!closed && (n.status === "done" || n.status === "error") && <VoiceNoteDelete noteId={n.id} label={`Vocale ${i + 1}`} />}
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
      </PhotosProvider>

      <InspectionControls
        ownerId={user.id}
        inspectionId={inspection.id}
        status={inspection.status as "open" | "closed"}
        assigned={!!client}
        processing={processing}
        clientName={client?.name ?? null}
        quote={{
          id: quoteRow.id,
          warnings: countWarnings(quote.warnings),
          blockers: sendBlockers(quote.warnings),
          missingBusiness: missingBusinessData(profile),
          sent: !!sent,
          options: {
            quoteId: quoteRow.id,
            ownerId: user.id,
            settings,
            defaults: {
              includedNotes: profile?.default_included_notes ?? null,
              excludedNotes: profile?.default_excluded_notes ?? null,
              conditions: profile?.default_conditions ?? null,
            },
            rooms,
            kinds,
            excludedCount: quote.notIncluded.length,
          },
        }}
      />
    </>
  );
}
