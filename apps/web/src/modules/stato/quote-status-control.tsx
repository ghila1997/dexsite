"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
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
  const [choosingLost, setChoosingLost] = useState(false);
  const [reason, setReason] = useState<LostReason>(lostReason ?? "price");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function save(next: QuoteStatus, why: LostReason | null) {
    setError(false);
    setBusy(true);
    const { error: err } = await createClient().from("quotes").update(statusPatch(next, why, new Date())).eq("id", quoteId);
    setBusy(false);
    if (err) return setError(true);
    setChoosingLost(false);
    router.refresh();
  }

  function pick(next: QuoteStatus) {
    if (next === status && next !== "lost") return;
    if (next === "lost") return setChoosingLost(true);
    setChoosingLost(false);
    void save(next, null);
  }

  return (
    <section className="tile stack-sm" aria-labelledby="stato-title">
      <h2 id="stato-title">Come va</h2>
      <div className="tabs" role="group" aria-label="Stato del preventivo">
        {QUOTE_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            className="tab"
            aria-pressed={s === status || (s === "lost" && choosingLost)}
            disabled={busy}
            onClick={() => pick(s)}
          >
            {STATUS_LABEL[s]}
          </button>
        ))}
      </div>
      {status === "lost" && !choosingLost && lostReason && (
        <span className="muted">Motivo: {LOST_REASON_LABEL[lostReason]}</span>
      )}
      {choosingLost && (
        <div className="stack-sm">
          <label>
            Perché è andato perso?
            <select value={reason} onChange={(e) => setReason(e.target.value as LostReason)}>
              {LOST_REASONS.map((r) => (
                <option key={r} value={r}>
                  {LOST_REASON_LABEL[r]}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => void save("lost", reason)} disabled={busy}>
            {busy ? "Salvataggio…" : "Segna come perso"}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="error">
          Non riesco a salvare. Riprova.
        </p>
      )}
    </section>
  );
}
