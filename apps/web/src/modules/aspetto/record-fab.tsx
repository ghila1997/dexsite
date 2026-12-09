"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { idbNoteStore } from "@/modules/audio/idb-store";
import type { PendingNote } from "@/modules/audio/queue";
import { formatTime, useRecorder, type Recorded } from "@/modules/audio/recorder";
import { syncNotes } from "@/modules/audio/sync";
import { Icon } from "./icons";

/** Sotto questa durata e' un tocco per sbaglio: non si salva nulla. */
const MIN_MS = 2000;

/**
 * Il microfono al centro della barra: un tocco e si registra subito. Il pulsante si allarga nel riquadro della
 * registrazione; con "Fine" nasce un sopralluogo "Da assegnare" (id generato qui, creato dalla coda anche senza rete)
 * e si apre. Il cliente si sceglie dopo, oppure lo propone l'AI da quello che si dice.
 */
export function RecordFab() {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);

  const onDone = useCallback(
    async (r: Recorded) => {
      if (r.durationMs < MIN_MS) return setMessage("Registrazione troppo breve: non salvata.");
      // Sessione letta dal telefono: funziona anche senza rete.
      const { data } = await createClient().auth.getSession();
      const ownerId = data.session?.user.id;
      if (!ownerId) return setMessage("Sessione scaduta: accedi di nuovo e riprova.");
      const inspectionId = crypto.randomUUID();
      const note: PendingNote = {
        id: crypto.randomUUID(),
        ownerId,
        inspectionId,
        blob: r.blob,
        mime: r.mime,
        durationMs: r.durationMs,
        createdAt: Date.now(),
        attempts: 0,
        createInspection: true,
      };
      try {
        await idbNoteStore.put(note);
      } catch {
        return setMessage("Impossibile salvare il vocale sul telefono. Riprova.");
      }
      const result = await syncNotes();
      if (result.sent.includes(note.id)) router.push(`/app/sopralluoghi/${inspectionId}`);
      else setMessage("Salvato sul telefono: verrà inviato appena torna la connessione. Lo trovi in Home, in «Da assegnare».");
    },
    [router],
  );
  const { recording, elapsed, error, start, stop, cancel } = useRecorder(onDone);
  const shown = error ?? message;

  return (
    <>
      <button
        type="button"
        className="nav-fab"
        onClick={() => {
          setMessage(null);
          void start();
        }}
        disabled={recording}
        aria-label="Registra un nuovo sopralluogo"
        data-guide="record"
      >
        <Icon name="mic" size={28} />
      </button>
      <span className="nav-fab-label" aria-hidden="true">
        Registra
      </span>

      {recording && (
        <div className="quick-rec" role="dialog" aria-modal="true" aria-label="Registrazione in corso">
          <div className="quick-rec-card morph-pop">
            <span className="rec-dot">Registrazione</span>
            <span className="quick-timer num" aria-live="off">
              {formatTime(elapsed)}
            </span>
            <span className="muted quick-hint">Puoi indicare cliente e indirizzo, es. «Sopralluogo da Anna Bianchi, via Olona 13»</span>
            <div className="quick-acts">
              <button type="button" className="btn ghost" onClick={() => void cancel()}>
                Annulla
              </button>
              <button type="button" className="btn" onClick={stop} data-guide="stop">
                <Icon name="check" /> Fine
              </button>
            </div>
          </div>
        </div>
      )}

      {shown && !recording && (
        <div className="quick-msg" role="status" onClick={() => setMessage(null)} data-guide={error ? "mic-error" : undefined}>
          {shown}
        </div>
      )}
    </>
  );
}
