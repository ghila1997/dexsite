"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { ChoiceList } from "@/modules/aspetto/choice-pop";
import { Icon } from "@/modules/aspetto/icons";
import { PopShell, usePopPlace } from "@/modules/aspetto/pop-shell";
import { LOST_REASONS, LOST_REASON_LABEL, QUOTE_STATUSES, STATUS_LABEL, statusPatch, type LostReason, type QuoteStatus } from "./status";

type Props = { quoteId: string; status: QuoteStatus; lostReason: LostReason | null };

/**
 * Come va il preventivo, come pastiglia nel riquadro del totale: un tocco apre la scelta dal pulsante.
 * "Perso" chiede il motivo nello stesso riquadro. Con la condivisione dall'app "Inviato" scatta da solo.
 */
export function StatusPop({ quoteId, status, lostReason }: Props) {
  const refreshData = useRefreshData();
  const btn = useRef<HTMLButtonElement>(null);
  const { place, open, close } = usePopPlace(btn);
  const [askReason, setAskReason] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  function shut() {
    setAskReason(false);
    close();
  }

  async function save(next: QuoteStatus, why: LostReason | null) {
    shut();
    setError(false);
    setBusy(true);
    const { error: err } = await createClient().from("quotes").update(statusPatch(next, why, new Date())).eq("id", quoteId);
    setBusy(false);
    if (err) return setError(true);
    refreshData();
  }

  const label = status === "lost" && lostReason ? `Rifiutato · ${LOST_REASON_LABEL[lostReason]}` : STATUS_LABEL[status];

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={`status-pop pill-${status}`}
        aria-haspopup="dialog"
        aria-expanded={place !== null}
        aria-label={`Stato: ${label}. Cambia`}
        disabled={busy}
        onClick={open}
      >
        {label} <Icon name="chevron" size={14} />
      </button>
      {error && (
        <span role="alert" className="error status-pop-error">
          Impossibile salvare. Riprova.
        </span>
      )}
      {place && (
        <PopShell title={askReason ? "Motivo del rifiuto" : "Stato del preventivo"} place={place} onClose={shut}>
          {askReason ? (
            <ChoiceList
              options={LOST_REASONS.map((r) => ({ value: r, label: LOST_REASON_LABEL[r] }))}
              current={status === "lost" ? lostReason : null}
              search={false}
              onPick={(r) => void save("lost", r as LostReason)}
            />
          ) : (
            <ChoiceList
              options={QUOTE_STATUSES.map((s) => ({ value: s, label: s === "lost" ? "Rifiutato…" : STATUS_LABEL[s] }))}
              current={status}
              search={false}
              onPick={(v) => {
                const next = v as QuoteStatus;
                if (next === "lost") return setAskReason(true);
                if (next === status) return shut();
                void save(next, null);
              }}
            />
          )}
        </PopShell>
      )}
    </>
  );
}
