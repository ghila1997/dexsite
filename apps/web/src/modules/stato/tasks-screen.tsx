"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { whatsappNumber } from "@/modules/clients/contact";
import { clientsQuery, overviewQuery } from "@/modules/memoria/queries";
import { Waiting } from "@/modules/memoria/waiting";
import { InspectionLink } from "@/modules/memoria/prefetch";
import { formatEuro } from "@/modules/prezzi/format";
import { romeDay } from "./due";
import { overviewFrom } from "./rows";
import { TaskBoard } from "./task-board";

/** Attivita' disegnate sul telefono, dagli stessi dati della Home. */
export function TasksScreen() {
  const done = useSearchParams().get("vista") === "fatte";
  const overviewRes = useQuery(overviewQuery);
  const clientsRes = useQuery(clientsQuery);
  const rows = overviewRes.data;
  const overview = useMemo(() => (rows ? overviewFrom(rows) : null), [rows]);

  if (!overview || clientsRes.isPending) return <Waiting error={overviewRes.isError && !rows} />;

  const { jobs, tasks } = overview;
  const open = tasks.filter((t) => !t.done);
  const finished = tasks.filter((t) => t.done);
  const followUps = jobs.filter((j) => j.followUp);
  const shown = done ? finished : open;

  return (
    <>
      <nav className="tabs" aria-label="Vista">
        <Link href="/app/attivita" className="tab" aria-current={!done ? "true" : undefined}>
          Da fare <span className="tab-n">{open.length + followUps.length}</span>
        </Link>
        <Link href="/app/attivita?vista=fatte" className="tab" aria-current={done ? "true" : undefined}>
          Fatte <span className="tab-n">{finished.length}</span>
        </Link>
      </nav>

      {!done && followUps.length > 0 && (
        <>
          <div className="sec">
            <h2 className="warn-text">Da sollecitare</h2>
          </div>
          <ul className="tile group rows">
            {followUps.map((j) => {
              const wa = j.phone ? whatsappNumber(j.phone) : null;
              return (
                <li key={j.inspectionId} className="row-item">
                  <InspectionLink inspectionId={j.inspectionId} className="row-open">
                    <span className="row-text">
                      <span className="row-title">Sollecitare {j.clientName} per il preventivo</span>
                      <span className="row-sub">
                        {j.title ?? j.address} · inviato {j.daysSinceSent} giorni fa{j.total !== null && ` · ${formatEuro(j.total)}`}
                      </span>
                    </span>
                  </InspectionLink>
                  <div className="chips">
                    {j.phone && (
                      <a className="chip action" href={`tel:${j.phone.replace(/[^\d+]/g, "")}`}>
                        Chiama
                      </a>
                    )}
                    {wa && (
                      <a className="chip action" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">
                        WhatsApp
                      </a>
                    )}
                    <InspectionLink inspectionId={j.inspectionId} className="chip action">
                      Aggiorna lo stato
                    </InspectionLink>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <TaskBoard
        tasks={shown}
        done={done}
        clients={(clientsRes.data ?? []).map((c) => ({ id: c.id, name: c.name }))}
        jobs={jobs.map((j) => ({
          inspectionId: j.inspectionId,
          clientId: j.clientId,
          clientName: j.clientName,
          label: [j.title ?? "Sopralluogo", j.address || null, new Date(j.startedAt).toLocaleDateString("it-IT", { day: "numeric", month: "short", timeZone: "Europe/Rome" })]
            .filter(Boolean)
            .join(" · "),
        }))}
        today={romeDay(new Date())}
        firstTime={!done && followUps.length === 0 && open.length === 0 && finished.length === 0}
        empty={
          done
            ? "Nessuna attività completata."
            : followUps.length === 0
              ? "Nessuna attività. Aggiungila con il +, o dettala in un vocale."
              : null
        }
      />
    </>
  );
}
