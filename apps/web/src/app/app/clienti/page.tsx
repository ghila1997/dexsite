import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { Icon } from "@/modules/aspetto/icons";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { clientInitials } from "@/modules/clients/contact";
import { matchesQuery, summarizeClients, type ClientSummary } from "@/modules/clients/summary";
import { formatEuro } from "@/modules/prezzi/format";
import { loadOverview } from "@/modules/stato/server";
import { StatusPill } from "@/modules/stato/status-pill";

export const metadata = { title: "Clienti · Cantiere" };

type Search = Promise<{ q?: string; filtro?: string }>;

export default function ClientsPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="page">
      <header className="page-head row">
        <h1>Clienti</h1>
        <Link className="cb acc push" href="/app/clienti/nuovo" aria-label="Nuovo cliente">
          <Icon name="plus" />
        </Link>
      </header>
      <Suspense fallback={<PageSkeleton />}>
        <ClientList searchParams={searchParams} />
      </Suspense>
      <BottomNav active="clienti" />
    </main>
  );
}

async function ClientList({ searchParams }: { searchParams: Search }) {
  const { q = "", filtro } = await searchParams;
  const waitingOnly = filtro === "attesa";
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: clients, error },
    overview,
  ] = await Promise.all([
    sessionUser(supabase),
    supabase.from("clients").select("id, name, created_at, sites(address)"),
    loadOverview(supabase, 500),
  ]);
  if (!user) redirect("/login");
  if (error || !overview) return <p className="error">Non riesco a caricare i clienti.</p>;

  if (!clients || clients.length === 0)
    return (
      <div className="tile stack">
        <p className="muted">Nessun cliente ancora.</p>
        <Link className="btn" href="/app/clienti/nuovo">
          Nuovo cliente
        </Link>
      </div>
    );

  const byId = new Map(clients.map((c) => [c.id, c]));
  const all = summarizeClients(clients, overview.jobs);
  const waitingCount = all.filter((c) => c.waiting).length;
  const shown = all.filter((c) => (!waitingOnly || c.waiting) && matchesQuery(byId.get(c.id)!, q));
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
      {shown.length > 0 && <p className="muted small-note">A destra: l&apos;ultimo preventivo del cliente.</p>}
    </>
  );
}

function ClientRowView({ c }: { c: ClientSummary }) {
  const sub = [c.address ?? "Nessun cantiere", c.jobCount > 0 ? `${c.jobCount} ${c.jobCount === 1 ? "lavoro" : "lavori"}` : null]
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
