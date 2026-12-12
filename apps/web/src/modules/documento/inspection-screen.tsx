"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { notFound, useParams } from "next/navigation";
import { useEffect, useMemo } from "react";
import { z } from "zod";
import { BackButton } from "@/modules/aspetto/back-button";
import { Icon } from "@/modules/aspetto/icons";
import { InspectionControls } from "@/modules/audio/inspection-controls";
import { DocumentView } from "@/modules/documento/document-view";
import { NoteStatus } from "@/modules/documento/note-status";
import { mediaPaths } from "@/modules/documento/inspection-rows";
import { laborTotalOf, rowToCatalogEntry, rowToDocItem } from "@/modules/documento/rows";
import { PhotosProvider } from "@/modules/foto/photos";
import { buildPdfData, changedSince, formatQuoteNumber, missingBusinessData, parseSnapshot, toPdfClient } from "@/modules/invio/data";
import { SentInfo } from "@/modules/invio/sent-info";
import { catalogQuery, ensureInspectionQuote, inspectionQuery, mediaQuery } from "@/modules/memoria/queries";
import { Waiting } from "@/modules/memoria/waiting";
import { ALL_KEY, buildClientQuote, internalTotals, lineNumbers, pricingOf } from "@/modules/preventivo/build";
import { InternalTotalsCard } from "@/modules/preventivo/internal-totals-card";
import { HeroWarnings } from "@/modules/preventivo/quote-warnings";
import { RepriceNotice } from "@/modules/preventivo/reprice";
import { currentPricingPatch, pricingChanged, rowToSettings } from "@/modules/preventivo/settings";
import { countWarnings, sendBlockers } from "@/modules/preventivo/summary";
import { matchHint, parseHint } from "@/modules/stato/hint";
import { InspectionMenu } from "@/modules/stato/inspection-menu";
import { coordsOf, mapsUrl } from "@/modules/stato/location";
import { LockedNotice } from "@/modules/stato/locked-notice";
import { PROCESSING } from "@/modules/stato/overview";
import { toPickClients } from "@/modules/stato/pick";
import { toLostReason, toStatus } from "@/modules/stato/status";
import { StatusPop } from "@/modules/stato/status-pop";
import { jobTitle, provisionalTitle } from "@/modules/stato/title";
import { TitleEdit } from "@/modules/stato/title-edit";
import { TodoBox } from "@/modules/stato/todo-box";
import { todoState } from "@/modules/stato/todo";
import { VoiceNoteDelete } from "@/modules/stato/voice-note-delete";

/** Finche' un vocale e' in elaborazione la scheda ricontrolla da sola (prima: AutoRefresh della pagina dal server). */
const PROCESSING_POLL_MS = 3_000;

function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * La scheda del sopralluogo disegnata sul telefono: compare subito con i dati in memoria (o preparati in anticipo
 * dalla Home) e si aggiorna da sola. Stessi conti e stessi componenti della pagina dal server di prima.
 */
export function InspectionScreen() {
  const { id } = useParams<{ id: string }>();
  const valid = z.uuid().safeParse(id).success;
  const queryClient = useQueryClient();
  const res = useQuery({
    ...inspectionQuery(id),
    enabled: valid,
    refetchInterval: (q) => (q.state.data?.notes.some((n) => PROCESSING.includes(n.status)) ? PROCESSING_POLL_MS : false),
  });
  const rows = res.data;
  const catalogRes = useQuery(catalogQuery);
  const paths = useMemo(() => (rows ? mediaPaths(rows) : { audio: [], photos: [] }), [rows]);
  const media = useQuery({ ...mediaQuery(id, paths), enabled: !!rows && (paths.audio.length > 0 || paths.photos.length > 0) });

  // Prima apertura: il preventivo nasce adesso (le schede preparate in anticipo non creano niente).
  const needsQuote = !!rows && !rows.quote;
  useEffect(() => {
    if (needsQuote && rows) void ensureInspectionQuote(queryClient, id, rows).catch(() => undefined);
  }, [needsQuote, rows, queryClient, id]);

  if (!valid) notFound();
  // Eliminato (anche da qui: la scheda resta un attimo sotto mentre si torna indietro) o di un altro account.
  if (rows === null) return <Gone />;
  if (!rows || !rows.quote || !catalogRes.data) return <Waiting error={(res.isError && !rows) || (catalogRes.isError && !catalogRes.data)} />;

  const { inspection, notes, profile, quote: quoteRow } = rows;
  const user = { id: quoteRow.owner_id };
  const items = rows.items.map(rowToDocItem);
  const settings = rowToSettings(quoteRow, profile);
  const laborTotal = laborTotalOf(inspection);
  const quote = buildClientQuote(items, settings, laborTotal);
  const totals = internalTotals(items, quote, profile?.hourly_cost ?? null);
  const catalog = catalogRes.data.map(rowToCatalogEntry);
  const processing = notes.some((n) => PROCESSING.includes(n.status));
  const urlByPath = new Map(Object.entries(media.data?.audio ?? {}));
  const photoUrl = media.data?.photos ?? {};
  const photos = rows.photos.flatMap((p) => {
    const url = photoUrl[p.storage_path];
    return url ? [{ id: p.id, itemId: p.item_id, url, path: p.storage_path, pending: false, createdAt: Date.parse(p.created_at) }] : [];
  });

  const client = inspection.clients;
  // Nato dal microfono e non ancora assegnato: il cliente detto nel vocale, confrontato dal codice, resta una proposta.
  // (Con un cliente unico l'elaborazione lo assegna da sola, senza avvisi: si corregge da «⋯» › Cambia cliente.)
  const hint = parseHint(inspection.client_hint);
  const suggestion = hint && !client ? matchHint(hint, toPickClients(rows.hintClients)) : null;
  const todo = todoState({
    hasClient: !!client,
    address: inspection.address,
    closed: inspection.status === "closed",
    processing,
    noteError: notes.some((n) => n.status === "error"),
    hint,
    suggestion,
  });
  const working = notes.filter((n) => n.status !== "done");
  const indexOf = new Map(notes.map((n, i) => [n.id, i + 1]));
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
  const rooms = buildClientQuote(items, { ...perGroup, groupMode: "room" }, laborTotal).groups.map((g) => ({ key: g.key, label: g.label ?? "", totalOnly: g.totalOnly }));
  const kinds = buildClientQuote(items, { ...perGroup, groupMode: "kind" }, laborTotal).groups.map((g) => ({ key: g.key, label: g.label ?? "", totalOnly: g.totalOnly }));
  const mapHref = mapsUrl(inspection);
  const backHref = client ? `/app/clienti/${client.id}` : "/app";
  const job = jobTitle(inspection.title, provisionalTitle(items, quote));
  const numbers = lineNumbers(quote);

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

      {/* Per la guida al primo accesso: i vocali sono finiti di elaborare (anche senza voci). */}
      {!processing && notes.length > 0 && <span hidden data-guide="notes-idle" data-count={notes.length} />}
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
        numbers={numbers}
        laborTotal={laborTotal}
        laborNumber={Object.entries(numbers).find(([id]) => id.startsWith("manodopera:"))?.[1]}
        locked={closed}
        lockedNotice={<LockedNotice inspectionId={inspection.id} quoteSent={quoteSent} clientName={client?.name ?? null} />}
        notesCount={notes.length}
        notes={
          notes.length === 0 ? (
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

function Gone() {
  return (
    <>
      <header className="topbar">
        <BackButton fallback="/app" />
      </header>
      <p className="muted empty">Sopralluogo non trovato: forse è stato eliminato.</p>
    </>
  );
}
