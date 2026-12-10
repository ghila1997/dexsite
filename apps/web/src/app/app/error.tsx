"use client";

import { useEffect } from "react";
import { Icon } from "@/modules/aspetto/icons";
import { openFeedback } from "@/modules/pareri/open";
import { reportError } from "@/modules/pareri/trail-store";

/**
 * Una schermata dell'app si e' rotta: l'errore si registra da solo, l'artigiano puo' riprovare o raccontare
 * cosa stava facendo (il modulo si apre sopra, con il codice dell'errore gia' allegato).
 */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;
  const message = error instanceof Error ? error.message : String(error);

  useEffect(() => {
    reportError("render", message, digest);
  }, [message, digest]);

  return (
    <main className="page app-error">
      <span className="app-error-ico" aria-hidden="true">
        <Icon name="alert" size={30} />
      </span>
      <h1>Qualcosa non ha funzionato</h1>
      <p className="muted">Abbiamo già ricevuto il rapporto tecnico. Puoi riprovare o raccontarci cosa stavi facendo.</p>
      <div className="app-error-actions">
        <button type="button" className="btn wide" onClick={() => retry()}>
          Riprova
        </button>
        <button type="button" className="btn ghost wide" onClick={() => openFeedback({ kind: "problem", from: "error", digest })}>
          Segnala il problema
        </button>
      </div>
    </main>
  );
}
