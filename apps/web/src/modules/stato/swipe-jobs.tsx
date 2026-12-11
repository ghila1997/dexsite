"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { useMemo, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/browser";
import { ConfirmView } from "@/modules/aspetto/action-pop";
import { PopShell } from "@/modules/aspetto/pop-shell";
import { placePop, type Place } from "@/modules/aspetto/pop-place";
import { GestureBody, useRowGestures } from "@/modules/aspetto/row-gestures";
import { forgetPending } from "@/modules/audio/forget";
import { deleteInspection, inspectionLines, summarizeInspection } from "./remove";

export type SwipeJob = {
  id: string;
  /** Domanda della conferma, es. "Eliminare il sopralluogo di Rossi?". */
  question: string;
  /** Il contenuto della riga (link al sopralluogo, PDF...). */
  content: ReactNode;
  /** Classe della riga che scorre (es. "job-row"). */
  lineClass?: string;
};

/**
 * Elenco di sopralluoghi (Home, scheda cliente) dove scorrendo una riga a sinistra la si elimina.
 * Sparisce un sopralluogo intero (vocali, righe, foto, preventivo): prima un riquadro di conferma
 * con il riepilogo, come «⋯› Elimina sopralluogo». Niente "Annulla" dopo: non si recupera.
 */
export function SwipeJobList({ jobs, className }: { jobs: SwipeJob[]; className: string }) {
  const refreshData = useRefreshData();
  const [asking, setAsking] = useState<{ job: SwipeJob; place: Place } | null>(null);
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const shown = jobs.filter((j) => !gone.has(j.id));

  // La conferma resta la stessa finche' e' aperta: il riepilogo si carica una volta.
  const confirm = useMemo(() => {
    if (!asking) return null;
    const id = asking.job.id;
    return {
      question: asking.job.question,
      load: async () => inspectionLines(await summarizeInspection(createClient(), id)),
      button: "Elimina tutto",
      footnote: "Non si può annullare.",
      run: async () => {
        await forgetPending(await deleteInspection(createClient(), id));
        setGone((s) => new Set(s).add(id));
        refreshData();
      },
    };
  }, [asking, refreshData]);

  const gestures = useRowGestures({
    ids: shown.map((j) => j.id),
    canDrag: false,
    swipe: (id) => ({
      left: {
        label: "Elimina",
        icon: "trash",
        tone: "danger",
        run: () => {
          const job = jobs.find((j) => j.id === id);
          const row = document.querySelector(`[data-job="${id}"]`);
          if (!job || !row) return;
          setAsking({ job, place: placePop(row.getBoundingClientRect(), window.innerWidth, window.innerHeight) });
        },
      },
      right: null,
    }),
  });

  return (
    <>
      <ul className={className}>
        {shown.map((j) => {
          const g = gestures.row(j.id);
          return (
            <li key={j.id} data-job={j.id} className="row-item gesture" {...g.liProps}>
              <GestureBody g={g} className={j.lineClass}>
                {j.content}
              </GestureBody>
            </li>
          );
        })}
      </ul>
      {asking && confirm && (
        <PopShell title="Elimina sopralluogo" place={asking.place} onClose={() => setAsking(null)}>
          <ConfirmView
            confirm={confirm}
            onCancel={() => setAsking(null)}
            onDone={() => setAsking(null)}
          />
        </PopShell>
      )}
    </>
  );
}
