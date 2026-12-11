"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { EmptyState } from "@/modules/aspetto/empty-state";
import { Icon } from "@/modules/aspetto/icons";
import { clientsQuery, overviewQuery } from "@/modules/memoria/queries";
import { Waiting } from "@/modules/memoria/waiting";
import { formatEuro } from "@/modules/prezzi/format";
import { overviewFrom } from "@/modules/stato/rows";
import { StatusPill } from "@/modules/stato/status-pill";
import { clientInitials } from "./contact";
import { matchesQuery, summarizeClients, type ClientSummary } from "./summary";

/** Elenco clienti disegnato sul telefono, con l'ultimo preventivo di ognuno dagli stessi dati della Home. */
export function ClientsScreen() {
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const waitingOnly = params.get("filtro") === "attesa";
  const clientsRes = useQuery(clientsQuery);
  const overviewRes = useQuery(overviewQuery);
  const rows = overviewRes.data;
  const overview = useMemo(() => (rows ? overviewFrom(rows) : null), [rows]);

  if (!overview || !clientsRes.data) return <Waiting error={(overviewRes.isError && !rows) || (clientsRes.isError && !clientsRes.data)} />;

  const clients = clientsRes.data;
  if (clients.length === 0)
    return <EmptyState title="Ancora nessun cliente" sub="Aggiungilo con il +, oppure dal sopralluogo quando lo registri." />;

  const all = summarizeClients(clients, overview.jobs);
  const waitingCount = all.filter((c) => c.waiting).length;
  const shown = all.filter((c) => (!waitingOnly || c.waiting) && matchesQuery(c, q));
  const keepQ = q ? `q=${encodeURIComponent(q)}` : "";

  return (
    <>
      <form className="search" role="search" action="/app/clienti">
        <Icon name="search" />
        <input type="search" name="q" defaultValue={q} placeholder="Cerca un cliente o un indirizzo" aria-label="Cerca" enterKeyHint="search" />
        {waitingOnly && <input type="hidden" name="filtro" value="attesa" />}
      </form>

      <nav className="tabs" aria-label="Filtra i clienti">
        <Link href={`/app/clienti${keepQ ? `?${keepQ}` : ""}`} className="tab" aria-current={!waitingOnly ? "true" : undefined}>
          Tutti <span className="tab-n">{all.length}</span>
        </Link>
        <Link href={`/app/clienti?filtro=attesa${keepQ ? `&${keepQ}` : ""}`} className="tab" aria-current={waitingOnly ? "true" : undefined}>
          In attesa di risposta <span className="tab-n">{waitingCount}</span>
        </Link>
      </nav>

      {shown.length === 0 ? (
        <p className="muted empty">{q ? `Nessun cliente per “${q}”.` : "Nessun cliente in attesa di risposta."}</p>
      ) : (
        <ul className="tile group rows">
          {shown.map((c) => (
            <ClientRowView key={c.id} c={c} />
          ))}
        </ul>
      )}
      {shown.length > 0 && <p className="muted small-note">Importo e stato dell&apos;ultimo preventivo.</p>}
    </>
  );
}

function ClientRowView({ c }: { c: ClientSummary }) {
  const sub = [c.last?.address || c.address, c.jobCount > 0 ? `${c.jobCount} ${c.jobCount === 1 ? "lavoro" : "lavori"}` : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <li>
      <Link href={`/app/clienti/${c.id}`} className="row-open">
        <span className="avatar" aria-hidden="true">
          {clientInitials(c.name)}
        </span>
        <span className="row-text">
          <span className="row-title">{c.name}</span>
          <span className="row-sub one-line">{sub}</span>
        </span>
        {c.last && (
          <span className="job-side">
            <span className="num">{c.last.total !== null ? formatEuro(c.last.total) : "—"}</span>
            <StatusPill status={c.last.status} />
          </span>
        )}
      </Link>
    </li>
  );
}
