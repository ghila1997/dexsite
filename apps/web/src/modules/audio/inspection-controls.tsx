"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { idbNoteStore } from "./idb-store";
import type { PendingNote } from "./queue";
import { formatTime, useRecorder, type Recorded } from "./recorder";
import { pendingCount, syncNotes } from "./sync";
import { Icon } from "@/modules/aspetto/icons";

type Props = { ownerId: string; inspectionId: string; status: "open" | "closed"; quoteHref: string; assigned: boolean };

/**
 * Registrazione dei vocali: "Registra vocale" fisso in basso, schermata a tutto schermo mentre registra,
 * coda offline (i vocali partono appena c'e' rete) e chiusura del sopralluogo.
 */
export function InspectionControls({ ownerId, inspectionId, status, quoteHref, assigned }: Props) {
  const router = useRouter();
  const [pending, setPending] = useState(0);
  const [closing, setClosing] = useState(false);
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
        return setLocalError("Non riesco a salvare il vocale sul telefono. Riprova.");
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

  async function closeInspection() {
    setLocalError(null);
    setClosing(true);
    const { error: err } = await createClient()
      .from("inspections")
      .update({ status: "closed", closed_at: new Date().toISOString() })
      .eq("id", inspectionId);
    setClosing(false);
    if (err) return setLocalError("Non riesco a chiudere il sopralluogo. Riprova.");
    router.refresh();
  }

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

  if (status === "closed") {
    return (
      <div className="dock">
        {notice}
        <div className="dock-row">
          <Link href={quoteHref} className="cta">
            <Icon name="doc" /> Preventivo
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="close-row">
        <button
          type="button"
          className="btn ghost"
          onClick={closeInspection}
          disabled={recording || pending > 0 || closing || !assigned}
          title={!assigned ? "Prima scegli di chi è" : pending > 0 ? "Aspetta che tutti i vocali siano inviati" : undefined}
        >
          {closing ? "Chiusura…" : "Chiudi sopralluogo"}
        </button>
      </div>

      <div className="dock">
        {notice}
        <div className="dock-row">
          <button type="button" className="cta" onClick={() => void start()} disabled={recording}>
            <Icon name="mic" /> Registra vocale
          </button>
          <Link href={quoteHref} className="cb big" aria-label="Preventivo">
            <Icon name="doc" />
          </Link>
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
              Tieni lo schermo acceso e l&apos;app aperta: se esci, la registrazione si ferma. Massimo 5 minuti.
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
