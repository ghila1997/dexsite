import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { Icon } from "@/modules/aspetto/icons";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { formatEuro } from "@/modules/prezzi/format";
import { computeStats, type Job } from "@/modules/stato/overview";
import { HomeSearch } from "@/modules/stato/home-search";
import { homeHref } from "@/modules/stato/home-href";
import { loadOverview, searchInspections } from "@/modules/stato/server";
import { DAY_GROUP_LABEL, QUOTE_STATUSES, STATUS_LABEL, dayGroup, relativeDay, type DayGroup, type QuoteStatus } from "@/modules/stato/status";
import { StatusPill } from "@/modules/stato/status-pill";

export const metadata = { title: "Cantiere" };

type Search = Promise<{ stato?: string; q?: string }>;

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
  const { stato, q: rawQ } = await searchParams;
  const filter = parseFilter(stato);
  const q = (rawQ ?? "").trim().slice(0, 80);
  const supabase = await createClient();
  // Ricerca: la fa il database su tutti i lavori (non solo gli ultimi 60).
  const found = q ? await searchInspections(supabase, q) : undefined;

  // Tutto in parallelo: ogni attesa in fila e' un viaggio in piu' fino al database.
  const [
    {
      data: { user },
    },
    overview,
    { data: profile },
  ] = await Promise.all([
    sessionUser(supabase),
    loadOverview(supabase, q ? 200 : 60, found ?? undefined),
    supabase.from("profiles").select("business_name").maybeSingle(),
  ]);
  if (!user) redirect("/login");
  if (!overview) return <p className="error">Impossibile caricare i sopralluoghi.</p>;

  const now = new Date();
  // Cercando, anche quelli da assegnare stanno nell'elenco.
  const unassigned = q ? [] : overview.jobs.filter((j) => j.unassigned);
  const jobs = q ? overview.jobs : overview.jobs.filter((j) => !j.unassigned);
  const count = (s: QuoteStatus) => jobs.filter((j) => j.status === s).length;
  const shown = filter ? jobs.filter((j) => j.status === filter) : jobs;
  const followUps = jobs.filter((j) => j.followUp);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const month = computeStats(jobs, monthStart);
  const monthName = new Intl.DateTimeFormat("it-IT", { month: "long", timeZone: "Europe/Rome" }).format(now);
  const hasDecisions = month.accepted + month.lost > 0;

  return (
    <>
      <header className="page-head row home-head">
        <div className="stack-xs head-title">
          <span className="muted">{greeting(now)}</span>
          <h1>{profile?.business_name || "Cantiere"}</h1>
        </div>
        <Link href="/app/tu" className="cb head-gear" aria-label="Profilo e impostazioni">
          <Icon name="settings" />
        </Link>
        <HomeSearch />
      </header>

      {!q && (
        <Link href="/app/statistiche" className="tile month">
          <span className="row-text">
            <span className="label">{monthName} · preventivi accettati</span>
            <strong className="num month-n">{formatEuro(month.won)}</strong>
          </span>
          <span className="month-side muted">
            {!hasDecisions && month.pendingCount === 0 && <span>Aggiorna lo stato dei preventivi per vedere l&apos;andamento</span>}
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
                      {j.processing ? <span className="acc-text">in elaborazione</span> : "Cliente da assegnare"}
                      {j.itemCount > 0 && ` · ${j.itemCount} ${j.itemCount === 1 ? "riga" : "righe"}`}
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
        <Link href={homeHref(q, null)} className="tab" aria-current={filter === null ? "true" : undefined}>
          Tutti <span className="tab-n">{jobs.length}</span>
        </Link>
        {QUOTE_STATUSES.map((s) => (
          <Link key={s} href={homeHref(q, s)} className="tab" aria-current={filter === s ? "true" : undefined}>
            {STATUS_LABEL[s]} <span className="tab-n">{count(s)}</span>
          </Link>
        ))}
      </nav>

      {shown.length === 0 ? (
        <p className="muted empty">
          {q
            ? `Nessun lavoro trovato per «${q}»${filter ? " in questo stato" : ""}.`
            : jobs.length === 0
              ? "Nessun sopralluogo. Tocca il microfono in basso per registrare il primo."
              : "Nessun lavoro in questo stato."}
        </p>
      ) : (
        groupByDay(shown, now).map((g) => (
          <section key={g.key} className="day-group" aria-label={DAY_GROUP_LABEL[g.key]}>
            <h2 className="group-label">{DAY_GROUP_LABEL[g.key]}</h2>
            <ul className="tile group rows">
              {g.jobs.map((j) => (
                <JobRow key={j.inspectionId} job={j} now={now} />
              ))}
            </ul>
          </section>
        ))
      )}

      {!q && followUps.length > 0 && (
        <>
          <div className="sec">
            <h2>Da sollecitare</h2>
            <Link href="/app/attivita">Tutte le attività</Link>
          </div>
          <ul className="tile group rows">
            {followUps.slice(0, 3).map((j) => (
              <li key={j.inspectionId}>
                <Link href={`/app/sopralluoghi/${j.inspectionId}`} className="row-open">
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

function groupByDay(jobs: Job[], now: Date): { key: DayGroup; jobs: Job[] }[] {
  const order: DayGroup[] = ["today", "week", "earlier"];
  return order.map((key) => ({ key, jobs: jobs.filter((j) => dayGroup(j.startedAt, now) === key) })).filter((g) => g.jobs.length > 0);
}

/** Cliente, poi il lavoro, poi quando e dove; a destra importo e stato. */
function JobRow({ job, now }: { job: Job; now: Date }) {
  const day = relativeDay(job.startedAt, now);
  const inProgress = job.open && job.status === "draft";
  // Inviato, accettato o rifiutato: la versione partita; bozza: com'e' adesso.
  const pdfHref =
    job.quoteId && job.total !== null
      ? `/api/quotes/${job.quoteId}/pdf${job.status !== "draft" && job.hasSentCopy ? "?quale=inviato" : ""}`
      : null;
  return (
    <li className={job.empty ? "job-row job-empty" : "job-row"}>
      <Link href={`/app/sopralluoghi/${job.inspectionId}`} className="row-open">
        <span className="row-text">
          <span className="row-title">{job.clientName}</span>
          <span className={job.titleProvisional ? "job-title provisional" : "job-title"}>
            {job.empty ? "Nessuna riga" : (job.title ?? "Sopralluogo")}
          </span>
          <span className="row-sub">
            {day}
            {job.address && ` · ${job.address}`}
            {job.processing && <span className="acc-text"> · vocale in elaborazione</span>}
          </span>
        </span>
        <span className="job-side">
          {job.total !== null && <span className="row-amount num">{formatEuro(job.total)}</span>}
          {inProgress ? <span className="pill pill-open">In corso</span> : <StatusPill status={job.status} />}
        </span>
      </Link>
      {!pdfHref && <span className="job-pdf" aria-hidden="true" />}
      {pdfHref && (
        <a
          href={pdfHref}
          target="_blank"
          rel="noopener"
          className="cb job-pdf"
          aria-label={job.status !== "draft" && job.hasSentCopy ? `PDF inviato a ${job.clientName}` : `Anteprima PDF di ${job.clientName}`}
        >
          <Icon name="doc" size={18} />
        </a>
      )}
    </li>
  );
}
