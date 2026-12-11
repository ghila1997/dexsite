"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { overviewQuery } from "@/modules/memoria/queries";
import { Waiting } from "@/modules/memoria/waiting";
import { formatEuro } from "@/modules/prezzi/format";
import { computeStats } from "./overview";
import { overviewFrom } from "./rows";
import { LOST_REASON_LABEL } from "./status";

/** Statistiche dell'anno dagli stessi dati della Home, gia' in memoria. */
export function StatsScreen() {
  const res = useQuery(overviewQuery);
  const rows = res.data;
  const overview = useMemo(() => (rows ? overviewFrom(rows) : null), [rows]);
  if (!overview) return <Waiting error={res.isError && !rows} />;

  const now = new Date();
  const s = computeStats(overview.jobs, new Date(now.getFullYear(), 0, 1));
  const decided = s.accepted + s.lost;
  const maxReason = Math.max(1, ...s.lostReasons.map((r) => r.count));
  const empty = decided === 0 && s.pendingCount === 0;

  if (empty) {
    return (
      <p className="muted empty">
        Nessun dato. Le statistiche compaiono quando aggiorni lo stato dei preventivi.
      </p>
    );
  }

  return (
    <>
      <section className="tile hero stack-sm">
        <span className="label">Preventivi accettati · {now.getFullYear()}</span>
        <strong className="big num">{formatEuro(s.won)}</strong>
        <span className="muted">
          IVA esclusa
          {s.accepted > 0 && (
            <>
              {" "}
              · margine stimato <b>{formatEuro(s.wonMargin)}</b>
            </>
          )}
        </span>
      </section>

      <div className="fields">
        <div className="tile metric">
          <span className="label">Accettati</span>
          <strong className="num metric-n">{s.rate !== null ? `${Math.round(s.rate * 100)}%` : "—"}</strong>
          <span className="muted">{decided > 0 ? `${s.accepted} su ${decided} con risposta` : "nessuna risposta"}</span>
        </div>
        <div className="tile metric">
          <span className="label">In attesa</span>
          <strong className="num metric-n">{formatEuro(s.pending)}</strong>
          <span className="muted">
            {s.pendingCount} {s.pendingCount === 1 ? "preventivo" : "preventivi"}
          </span>
        </div>
        <div className="tile metric">
          <span className="label">Tempo di risposta</span>
          <strong className="num metric-n">
            {s.avgResponseDays !== null ? `${String(s.avgResponseDays).replace(".", ",")} giorni` : "—"}
          </strong>
          <span className="muted">in media</span>
        </div>
        <div className="tile metric">
          <span className="label">Importo medio</span>
          <strong className="num metric-n">{s.avgJob !== null ? formatEuro(s.avgJob) : "—"}</strong>
          <span className="muted">preventivi accettati</span>
        </div>
      </div>

      {s.lostReasons.length > 0 && (
        <section className="tile stack-sm">
          <h2>Motivi di rifiuto</h2>
          {s.lostReasons.map((r) => (
            <div key={r.reason} className="bar-row">
              <span>{r.reason === "unknown" ? "Motivo non indicato" : LOST_REASON_LABEL[r.reason]}</span>
              <span className="muted">{r.count}</span>
              <span className="bar" aria-hidden="true">
                <span className="bar-fill" style={{ width: `${(r.count / maxReason) * 100}%` }} />
              </span>
            </div>
          ))}
        </section>
      )}
      <p className="muted">Dati riservati. Preventivi con esito dall&apos;inizio dell&apos;anno.</p>
    </>
  );
}
