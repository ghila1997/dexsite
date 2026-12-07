"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { idbNoteStore } from "./idb-store";
import type { PendingNote } from "./queue";
import { formatTime, useRecorder, type Recorded } from "./recorder";
import { pendingCount, syncNotes } from "./sync";
import { Icon } from "@/modules/aspetto/icons";
import { SendQuote } from "@/modules/invio/send-quote";
import type { QuoteOptionsProps } from "@/modules/preventivo/quote-options";
import type { SendBlocker } from "@/modules/preventivo/summary";

type Props = {
  ownerId: string;
  inspectionId: string;
  status: "open" | "closed";
  assigned: boolean;
  /** Il preventivo di questo sopralluogo: si invia dalla barra in basso. */
  quote: {
    id: string;
    warnings: number;
    /** Righe che bloccano l'invio (costo d'acquisto mancante, prezzo sotto il costo). */
    blockers: SendBlocker[];
    missingBusiness: boolean;
    sent: boolean;
    options: Omit<QuoteOptionsProps, "onSaved">;
  };
};

/**
 * Registrazione dei vocali: "Registra vocale" fisso in basso, schermata a tutto schermo mentre registra,
 * coda offline (i vocali partono appena c'e' rete) e invio del preventivo. Chiudere il sopralluogo sta nel menu «⋯».
 */
export function InspectionControls({ ownerId, inspectionId, status, assigned, quote }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(0);
  const [localError, setLocalError] = useState<string | null>(null);

  const refreshPending = useCallback(async () => setPending(await pendingCount(inspectionId)), [inspectionId]);

  const sync = useCallback(async () => {
    const result = await syncNotes(() => router.refresh());
    await refreshPending();
    if (result.sent.length > 0) router.refresh();
  }, [refreshPending, router]);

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

  const sendProps = {
    quoteId: quote.id,
    warnings: quote.warnings,
    blockers: quote.blockers,
    inspectionId,
    missingBusiness: quote.missingBusiness,
    options: quote.options,
  };
  const noClient = assigned ? undefined : "Assegna prima il cliente";

  if (status === "closed") {
    return (
      <div className="dock">
        {notice}
        <div className="dock-row">
          <SendQuote {...sendProps} variant="wide" label={quote.sent ? "Invia di nuovo" : "Invia al cliente"} disabledReason={noClient} />
          <a href={`/api/quotes/${quote.id}/pdf`} target="_blank" rel="noopener" className="cb big" aria-label="Vedi PDF">
            <Icon name="eye" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="dock">
        {notice}
        <div className="dock-row">
          <button type="button" className="cta" onClick={() => void start()} disabled={recording}>
            <Icon name="mic" /> Registra vocale
          </button>
          <SendQuote {...sendProps} variant="round" disabledReason={noClient} />
        </div>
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
            <button type="button" className="rec-stop" onClick={stop} aria-label="Fine, salva il vocale">
              <i />
            </button>
            <span className="rec-side rec-label">Fine</span>
          </div>
        </div>
      )}
    </>
  );
}
