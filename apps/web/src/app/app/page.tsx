import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { Icon } from "@/modules/aspetto/icons";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { formatEuro } from "@/modules/prezzi/format";
import { computeStats, type Job } from "@/modules/stato/overview";
import { loadOverview } from "@/modules/stato/server";
import { QUOTE_STATUSES, STATUS_LABEL, relativeDay, type QuoteStatus } from "@/modules/stato/status";
import { StatusPill } from "@/modules/stato/status-pill";

export const metadata = { title: "Cantiere" };

type Search = Promise<{ stato?: string }>;

export default function AppPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="page">
      <Suspense fallback={<PageSkeleton hero />}>
        <Home searchParams={searchParams} />
      </Suspense>
      <BottomNav active="home" />
    </main>
  );
}

function greeting(now: Date): string {
  const h = Number(new Intl.DateTimeFormat("it-IT", { hour: "numeric", hour12: false, timeZone: "Europe/Rome" }).format(now));
  return h < 13 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera";
}

function parseFilter(v: string | undefined): QuoteStatus | null {
  return (QUOTE_STATUSES as readonly string[]).includes(v ?? "") ? (v as QuoteStatus) : null;
}

async function Home({ searchParams }: { searchParams: Search }) {
  const { stato } = await searchParams;
  const filter = parseFilter(stato);
  const supabase = await createClient();

  // Tutto in parallelo: ogni attesa in fila e' un viaggio in piu' fino al database.
  const [
    {
      data: { user },
    },
    overview,
    { data: profile },
  ] = await Promise.all([
    sessionUser(supabase),
    loadOverview(supabase, 60),
    supabase.from("profiles").select("business_name").maybeSingle(),
  ]);
  if (!user) redirect("/login");
  if (!overview) return <p className="error">Non riesco a caricare i sopralluoghi.</p>;

  const now = new Date();
  const unassigned = overview.jobs.filter((j) => j.unassigned);
  const jobs = overview.jobs.filter((j) => !j.unassigned);
  const count = (s: QuoteStatus) => jobs.filter((j) => j.status === s).length;
  const shown = filter ? jobs.filter((j) => j.status === filter) : jobs;
  const followUps = jobs.filter((j) => j.followUp);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const month = computeStats(jobs, monthStart);
  const monthName = new Intl.DateTimeFormat("it-IT", { month: "long", timeZone: "Europe/Rome" }).format(now);
  const hasDecisions = month.accepted + month.lost > 0;

  return (
    <>
      <header className="page-head row">
        <div className="stack-xs">
          <span className="muted">{greeting(now)}</span>
          <h1>{profile?.business_name || "Cantiere"}</h1>
        </div>
        <Link href="/app/tu" className="cb push" aria-label="Impostazioni: impresa, prezzi, aspetto">
          <Icon name="settings" />
        </Link>
      </header>

      {(
        <Link href="/app/statistiche" className="tile month">
          <span className="row-text">
            <span className="label">{monthName} · lavori presi</span>
            <strong className="num month-n">{formatEuro(month.won)}</strong>
          </span>
          <span className="month-side muted">
            {!hasDecisions && month.pendingCount === 0 && <span>Segna gli esiti per vedere come va</span>}
            {hasDecisions && (
              <span>
                <b>{month.accepted} su {month.accepted + month.lost}</b> accettati
              </span>
            )}
            {month.pendingCount > 0 && (
              <span>
                <b>{formatEuro(month.pending)}</b> in attesa
              </span>
            )}
          </span>
          <Icon name="next" />
        </Link>
      )}


      {unassigned.length > 0 && (
        <>
          <div className="sec">
            <h2>Da assegnare</h2>
          </div>
          <ul className="tile group rows unassigned">
            {unassigned.map((j) => (
              <li key={j.inspectionId}>
                <Link href={`/app/sopralluoghi/${j.inspectionId}`} className="row-open">
                  <span className="cb acc" aria-hidden="true">
                    <Icon name="mic" />
                  </span>
                  <span className="row-text">
                    <span className="row-title">Vocale del {relativeDay(j.startedAt, now)}</span>
                    <span className="row-sub">
                      {j.processing ? <span className="acc-text">in lavorazione</span> : "Tocca per scegliere di chi è"}
                      {j.itemCount > 0 && ` · ${j.itemCount} ${j.itemCount === 1 ? "voce" : "voci"}`}
                    </span>
                  </span>
                  <Icon name="next" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <nav className="tabs" aria-label="Filtra per stato">
        <Link href="/app" className="tab" aria-current={filter === null ? "true" : undefined}>
          Tutti <span className="tab-n">{jobs.length}</span>
        </Link>
        {QUOTE_STATUSES.map((s) => (
          <Link key={s} href={`/app?stato=${s}`} className="tab" aria-current={filter === s ? "true" : undefined}>
            {STATUS_LABEL[s]} <span className="tab-n">{count(s)}</span>
          </Link>
        ))}
      </nav>

      {shown.length === 0 ? (
        <p className="muted empty">
          {jobs.length === 0
            ? "Nessun sopralluogo ancora. Tocca il microfono in basso e parla: il resto lo fa l'app."
            : "Nessun lavoro in questo stato."}
        </p>
      ) : (
        <ul className="tile group rows">
          {shown.map((j) => (
            <JobRow key={j.inspectionId} job={j} now={now} />
          ))}
        </ul>
      )}

      {followUps.length > 0 && (
        <>
          <div className="sec">
            <h2>Da risentire</h2>
            <Link href="/app/attivita">Tutte le attività</Link>
          </div>
          <ul className="tile group rows">
            {followUps.slice(0, 3).map((j) => (
              <li key={j.inspectionId}>
                <Link href={`/app/sopralluoghi/${j.inspectionId}/preventivo`} className="row-open">
                  <span className="row-text">
                    <span className="row-title">
                      {j.clientName} · {j.address}
                    </span>
                    <span className="row-sub warn-text">Inviato {j.daysSinceSent} giorni fa, nessuna risposta</span>
                  </span>
                  {j.total !== null && <span className="row-amount num">{formatEuro(j.total)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function JobRow({ job, now }: { job: Job; now: Date }) {
  return (
    <li>
      <Link href={`/app/sopralluoghi/${job.inspectionId}`} className="row-open">
        <span className="row-text">
          <span className="row-title">{job.address || job.clientName}</span>
          <span className="row-sub">
            {job.clientName} · {relativeDay(job.startedAt, now)}
            {job.itemCount > 0 && ` · ${job.itemCount} ${job.itemCount === 1 ? "voce" : "voci"}`}
            {job.processing && <span className="acc-text"> · vocale in lavorazione</span>}
          </span>
        </span>
        <span className="job-side">
          <span className="row-amount num">{job.total !== null ? formatEuro(job.total) : "—"}</span>
          <StatusPill status={job.status} />
        </span>
      </Link>
    </li>
  );
}
