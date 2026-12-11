"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { useCallback, useEffect, useState } from "react";
import { idbNoteStore } from "./idb-store";
import type { PendingNote } from "./queue";
import { formatTime, useRecorder, type Recorded } from "./recorder";
import { pendingCount, syncNotes } from "./sync";
import { ConfirmButton } from "@/modules/aspetto/action-pop";
import { Icon } from "@/modules/aspetto/icons";
import { reopenConfirm } from "@/modules/stato/inspection-menu";
import { PdfLink } from "@/modules/invio/pdf-link";
import { SendQuote } from "@/modules/invio/send-quote";
import type { QuoteOptionsProps } from "@/modules/preventivo/quote-options";
import type { SendBlocker } from "@/modules/preventivo/summary";

type Props = {
  ownerId: string;
  inspectionId: string;
  status: "open" | "closed";
  assigned: boolean;
  /** Vocali ancora in elaborazione sul server: l'invio aspetta, altrimenti le loro righe arriverebbero dopo. */
  processing: boolean;
  /** Per la conferma di "Riapri" dal lucchetto, a sopralluogo chiuso. */
  clientName: string | null;
  /** Il preventivo di questo sopralluogo: si invia dalla barra in basso. */
  quote: {
    id: string;
    warnings: number;
    /** Righe che bloccano l'invio (costo d'acquisto mancante, prezzo sotto il costo). */
    blockers: SendBlocker[];
    missingBusiness: string[];
    sent: boolean;
    options: Omit<QuoteOptionsProps, "onSaved">;
  };
};

/**
 * Barra in basso del sopralluogo: Anteprima PDF, il microfono al centro (come in Home; a preventivo bloccato un lucchetto
 * che chiede se modificarlo) e Invia. Registrazione dei vocali: schermata a tutto schermo mentre registra,
 * coda offline (i vocali partono appena c'e' rete) e invio del preventivo, che lo blocca.
 */
export function InspectionControls({ ownerId, inspectionId, status, assigned, processing, clientName, quote }: Props) {
  const refreshData = useRefreshData();
  const [pending, setPending] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);

  const refreshPending = useCallback(async () => setPending(await pendingCount(inspectionId)), [inspectionId]);

  const sync = useCallback(async () => {
    const result = await syncNotes(() => refreshData());
    await refreshPending();
    if (result.sent.length > 0) refreshData();
  }, [refreshPending, refreshData]);

  const onDone = useCallback(
    async (r: Recorded) => {
      const note: PendingNote = {
        id: crypto.randomUUID(),
        ownerId,
        inspectionId,
        blob: r.blob,
        mime: r.mime,
        durationMs: r.durationMs,
        createdAt: Date.now(),
        attempts: 0,
      };
      try {
        await idbNoteStore.put(note);
      } catch {
        return setLocalError("Impossibile salvare il vocale sul telefono. Riprova.");
      }
      await sync();
    },
    [ownerId, inspectionId, sync],
  );
  const { recording, elapsed, error: recError, start, stop, cancel } = useRecorder(onDone);
  const error = recError ?? localError;

  // Al caricamento e quando torna la rete: invia cio' che e' rimasto in coda.
  useEffect(() => {
    const run = () => void sync();
    run();
    window.addEventListener("online", run);
    return () => window.removeEventListener("online", run);
  }, [sync]);

  const notice = (
    <>
      {pending > 0 && (
        <p role="status" className="dock-note">
          {pending} {pending === 1 ? "vocale" : "vocali"} in attesa di invio: partono da soli appena c&apos;è rete.
        </p>
      )}
      {error && (
        <p role="alert" className="dock-note error">
          {error}
        </p>
      )}
    </>
  );

  const closed = status === "closed";
  const sendProps = {
    quoteId: quote.id,
    warnings: quote.warnings,
    blockers: quote.blockers,
    inspectionId,
    missingBusiness: quote.missingBusiness,
    // Bloccato: si puo' rimandare lo stesso PDF, ma le opzioni si cambiano solo dopo "Modifica".
    options: closed ? undefined : quote.options,
  };
  const waitReason = !assigned
    ? "Assegna prima il cliente"
    : pending > 0 || processing
      ? "Attendi che i vocali siano elaborati"
      : undefined;

  return (
    <>
      <div className="dock">
        {notice}
        <nav className="dock-bar" aria-label="Azioni del sopralluogo">
          {/* GET: il PDF com'e' adesso, senza numero e senza invio. */}
          <PdfLink href={`/api/quotes/${quote.id}/pdf`} className="dock-slot" aria-label="Anteprima del PDF" data-guide="preview">
            <Icon name="doc" />
            Anteprima
          </PdfLink>
          <span className="dock-mid">
            {closed ? (
              <ConfirmButton
                title="Preventivo bloccato"
                className="dock-mic locked"
                confirm={reopenConfirm(inspectionId, quote.sent, clientName, () => refreshData())}
              >
                <Icon name="lock" size={28} />
                <span className="sr-only">Preventivo bloccato: tocca per modificarlo</span>
              </ConfirmButton>
            ) : (
              <button type="button" className="dock-mic" onClick={() => void start()} disabled={recording} aria-label="Registra un vocale" data-guide="again">
                <Icon name="mic" size={30} />
              </button>
            )}
          </span>
          <SendQuote {...sendProps} variant="slot" guide label={quote.sent ? "Invia di nuovo al cliente" : "Invia al cliente"} disabledReason={waitReason} />
        </nav>
      </div>

      {recording && (
        <div className="rec-screen" role="dialog" aria-modal="true" aria-label="Registrazione in corso">
          <div className="tile hero rec-main">
            <span className="rec-dot">Registrazione</span>
            <span className="timer num" aria-live="off">
              {formatTime(elapsed)}
            </span>
            <span className="rec-pulse" aria-hidden="true" />
            <span className="muted">
              Mantieni lo schermo acceso e l&apos;app aperta: uscendo la registrazione si interrompe. Durata massima 5 minuti.
            </span>
          </div>
          <div className="rec-bar">
            <button type="button" className="rec-side" onClick={() => void cancel()}>
              <span className="cb">
                <Icon name="close" />
              </span>
              Annulla
            </button>
            <button type="button" className="rec-stop" onClick={stop} aria-label="Fine, salva il vocale" data-guide="stop">
              <i />
            </button>
            <span className="rec-side rec-label">Fine</span>
          </div>
        </div>
      )}
    </>
  );
}
