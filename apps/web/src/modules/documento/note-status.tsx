"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { requestProcessing } from "./process-client";

const LABELS: Record<string, string> = {
  pending: "In attesa di elaborazione…",
  transcribing: "Trascrizione in corso…",
  extracting: "Aggiornamento in corso…",
  done: "Elaborato",
};

type Props = { id: string; status: string; error: string | null };

export function NoteStatus({ id, status, error }: Props) {
  const router = useRouter();
  const started = useRef(false);

  // Un vocale ancora "in attesa" (richiesta persa, pagina riaperta) riparte da solo, una volta.
  useEffect(() => {
    if (status !== "pending" || started.current) return;
    started.current = true;
    void requestProcessing([id]).then(() => router.refresh());
  }, [id, status, router]);

  if (status === "error") {
    return (
      <span className="stack">
        <span className="error" role="alert">
          Elaborazione non riuscita{error ? `: ${error}` : ""}.
        </span>
        <button
          type="button"
          className="secondary"
          onClick={() => void requestProcessing([id]).then(() => router.refresh())}
        >
          Riprova
        </button>
      </span>
    );
  }
  return <span className="muted">{LABELS[status] ?? status}</span>;
}
