"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { ChoicePop } from "@/modules/aspetto/choice-pop";
import {
  LOST_REASONS,
  LOST_REASON_LABEL,
  QUOTE_STATUSES,
  STATUS_LABEL,
  statusPatch,
  type LostReason,
  type QuoteStatus,
} from "./status";

type Props = { quoteId: string; status: QuoteStatus; lostReason: LostReason | null };

/**
 * Come va questo preventivo: da preparare, inviato, accettato, perso (con il motivo).
 * Lo sposta l'artigiano; con l'invio dall'app (PDF e condivisione) "Inviato" scattera' da solo.
 */
export function QuoteStatusControl({ quoteId, status, lostReason }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function save(next: QuoteStatus, why: LostReason | null) {
    setError(false);
    setBusy(true);
    const { error: err } = await createClient().from("quotes").update(statusPatch(next, why, new Date())).eq("id", quoteId);
    setBusy(false);
    if (err) return setError(true);
    router.refresh();
  }

  return (
    <section className="tile stack-sm" aria-labelledby="stato-title">
      <h2 id="stato-title">Come va</h2>
      <div className="tabs" role="group" aria-label="Stato del preventivo">
        {QUOTE_STATUSES.map((s) =>
          s === "lost" ? (
            // "Perso" chiede il motivo: la scelta si apre dal pulsante, un tocco salva.
            <ChoicePop
              key={s}
              title="Perché è andato perso?"
              className="tab"
              pressed={status === "lost"}
              disabled={busy}
              options={LOST_REASONS.map((r) => ({ value: r, label: LOST_REASON_LABEL[r] }))}
              current={status === "lost" ? lostReason : null}
              onPick={(r) => void save("lost", r as LostReason)}
            >
              {STATUS_LABEL[s]}
            </ChoicePop>
          ) : (
            <button
              key={s}
              type="button"
              className="tab"
              aria-pressed={s === status}
              disabled={busy}
              onClick={() => s !== status && void save(s, null)}
            >
              {STATUS_LABEL[s]}
            </button>
          ),
        )}
      </div>
      {status === "lost" && lostReason && <span className="muted">Motivo: {LOST_REASON_LABEL[lostReason]}</span>}
      {error && (
        <p role="alert" className="error">
          Non riesco a salvare. Riprova.
        </p>
      )}
    </section>
  );
}
