"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Icon } from "@/modules/aspetto/icons";
import { EmptyState } from "@/modules/aspetto/empty-state";
import { ProfileLink } from "@/modules/aspetto/profile-button";
import { showStart, startItems } from "@/modules/guida/start";
import { StartCard } from "@/modules/guida/start-card";
import { PdfLink } from "@/modules/invio/pdf-link";
import { logoQuery, meQuery, profileQuery, sessionQuery, overviewQuery, ratedQuery, searchQuery, sentCountQuery } from "@/modules/memoria/queries";
import { Waiting } from "@/modules/memoria/waiting";
import { InspectionLink, usePrefetchInspections } from "@/modules/memoria/prefetch";
import { RATING_PROMPT, showRating } from "@/modules/pareri/rating";
import { RatingCard } from "@/modules/pareri/rating-card";
import { formatEuro } from "@/modules/prezzi/format";
import { HomeTools } from "./home-tools";
import { parseHomeFilter, type HomeFilter } from "./home-href";
import { computeStats, PROCESSING, type Job } from "./overview";
import { overviewFrom } from "./rows";
import { DAY_GROUP_LABEL, dayGroup, relativeDay, type DayGroup } from "./status";
import { StatusPill } from "./status-pill";
import { SwipeJobList } from "./swipe-jobs";

/** Finche' un vocale e' in elaborazione la Home ricontrolla da sola, come faceva la pagina dal server. */
const PROCESSING_POLL_MS = 4_000;

function greeting(now: Date): string {
  const h = Number(new Intl.DateTimeFormat("it-IT", { hour: "numeric", hour12: false, timeZone: "Europe/Rome" }).format(now));
  return h < 13 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera";
}

/** La Home disegnata sul telefono: compare subito con i dati in memoria e si aggiorna da sola. */
export function HomeScreen({ banner }: { banner?: ReactNode }) {
  const params = useSearchParams();
  const filter = parseHomeFilter(params.get("stato") ?? undefined);
  const q = (params.get("q") ?? "").trim().slice(0, 80);

  const overviewRes = useQuery({
    ...overviewQuery,
    refetchInterval: (query) => (query.state.data?.inspections.some((i) => i.voice_notes.some((v) => PROCESSING.includes(v.status))) ? PROCESSING_POLL_MS : false),
  });
  const meRes = useQuery(meQuery);
  const found = useQuery(searchQuery(q));
  const sent = useQuery(sentCountQuery);
  const rated = useQuery(ratedQuery(RATING_PROMPT));
  const logo = useQuery(logoQuery(meRes.data?.logo_path));

  const rows = overviewRes.data;
  const overview = useMemo(() => (rows ? overviewFrom(rows) : null), [rows]);
  // Le schede dei lavori piu' recenti si preparano in sottofondo: toccandoli compaiono subito.
  usePrefetchInspections(useMemo(() => rows?.inspections.map((i) => i.id) ?? [], [rows]));
  // Anche il profilo completo: Impostazioni e le sue pagine si aprono subito.
  const queryClient = useQueryClient();
  useEffect(() => {
    void queryClient.prefetchQuery(profileQuery);
    void queryClient.prefetchQuery(sessionQuery);
  }, [queryClient]);

  if (!overview || meRes.isPending) return <Waiting error={overviewRes.isError && !rows} />;

  const profile = meRes.data ?? null;
  const now = new Date();
  const foundIds = q && found.data ? new Set(found.data) : null;
  const allJobs = foundIds ? overview.jobs.filter((j) => foundIds.has(j.inspectionId)) : q ? [] : overview.jobs;

  const start = startItems({
    hasInspection: overview.jobs.length > 0,
    businessName: profile?.business_name ?? null,
    vatNumber: profile?.vat_number ?? null,
    hourlyRate: profile?.hourly_rate ?? null,
    dailyRate: profile?.daily_rate ?? null,
    hasSentQuote: overview.jobs.some((j) => j.status !== "draft"),
  });
  // Cercando, anche quelli da assegnare stanno nell'elenco.
  const unassigned = q ? [] : allJobs.filter((j) => j.unassigned);
  const jobs = q ? allJobs : allJobs.filter((j) => !j.unassigned);
  const matches = (j: Job, f: HomeFilter) => (f === "sollecitare" ? j.followUp : j.status === f);
  const counts = {
    draft: jobs.filter((j) => matches(j, "draft")).length,
    sent: jobs.filter((j) => matches(j, "sent")).length,
    accepted: jobs.filter((j) => matches(j, "accepted")).length,
    lost: jobs.filter((j) => matches(j, "lost")).length,
    sollecitare: jobs.filter((j) => matches(j, "sollecitare")).length,
  };
  const shown = filter ? jobs.filter((j) => matches(j, filter)) : jobs;
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const month = computeStats(jobs, monthStart);
  const monthName = new Intl.DateTimeFormat("it-IT", { month: "long", timeZone: "Europe/Rome" }).format(now);
  const searching = Boolean(q) && found.isPending;

  return (
    <>
      <header className="page-head row home-head">
        {logo.data && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo.data} alt="" className="home-logo" />
        )}
        <div className="stack-xs head-title">
          <span className="muted">
            {greeting(now)}
            {profile?.first_name ? `, ${profile.first_name}` : ""}
          </span>
          <h1>{profile?.business_name || "Dexsite"}</h1>
        </div>
        <ProfileLink />
      </header>

      {banner}

      {!q && profile && showStart(profile.guide_step === "finished", profile.start_hidden, start) && <StartCard ownerId={profile.owner_id} items={start} />}
      {!q && sent.data !== undefined && rated.data !== undefined && showRating(sent.data, rated.data) && <RatingCard />}

      {!q && (
        <Link href="/app/statistiche" className="tile anchor month">
          <span className="month-name">{monthName}</span>
          <span className="month-figs">
            <span>
              <b className="num">{formatEuro(month.won)}</b> accettati
            </span>
            {month.pendingCount > 0 && (
              <span>
                <b className="num">{formatEuro(month.pending)}</b> in attesa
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
          <SwipeJobList
            className="tile group rows unassigned"
            jobs={unassigned.map((j) => ({
              id: j.inspectionId,
              question: "Eliminare questo sopralluogo?",
              content: (
                <InspectionLink inspectionId={j.inspectionId} className="row-open">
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
                </InspectionLink>
              ),
            }))}
          />
        </>
      )}

      <HomeTools counts={counts} total={jobs.length} />

      {searching ? null : !q && jobs.length === 0 && unassigned.length === 0 ? (
        <EmptyState title="Il primo sopralluogo" sub="Tocca il microfono e racconta il lavoro, oppure il + per scriverlo." />
      ) : shown.length === 0 ? (
        <p className="muted empty">
          {q
            ? `Nessun lavoro trovato per «${q}»${filter ? " con questo filtro" : ""}.`
            : jobs.length === 0
              ? "Nessun sopralluogo. Tocca il microfono per registrare il primo, o il + per scriverlo."
              : "Nessun lavoro con questo filtro."}
        </p>
      ) : (
        groupByDay(shown, now).map((g) => (
          <section key={g.key} className="day-group" aria-label={DAY_GROUP_LABEL[g.key]}>
            <h2 className="group-label">{DAY_GROUP_LABEL[g.key]}</h2>
            <SwipeJobList
              className="tile group rows"
              jobs={g.jobs.map((j) => ({
                id: j.inspectionId,
                question: `Eliminare il sopralluogo di ${j.clientName}?`,
                lineClass: j.empty ? "job-row job-empty" : "job-row",
                content: <JobRow job={j} now={now} />,
              }))}
            />
          </section>
        ))
      )}
    </>
  );
}

function groupByDay(jobs: Job[], now: Date): { key: DayGroup; jobs: Job[] }[] {
  const order: DayGroup[] = ["today", "week", "earlier"];
  return order.map((key) => ({ key, jobs: jobs.filter((j) => dayGroup(j.startedAt, now) === key) })).filter((g) => g.jobs.length > 0);
}

/** Cliente, poi il lavoro, poi quando e dove; a destra importo e stato. Scorrendo a sinistra: elimina (SwipeJobList). */
function JobRow({ job, now }: { job: Job; now: Date }) {
  const day = relativeDay(job.startedAt, now);
  const inProgress = job.open && job.status === "draft";
  // Inviato, accettato o rifiutato: la versione partita; bozza: com'e' adesso.
  const pdfHref =
    job.quoteId && job.total !== null
      ? `/api/quotes/${job.quoteId}/pdf${job.status !== "draft" && job.hasSentCopy ? "?quale=inviato" : ""}`
      : null;
  return (
    <>
      <InspectionLink inspectionId={job.inspectionId} className="row-open">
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
      </InspectionLink>
      {!pdfHref && <span className="job-pdf" aria-hidden="true" />}
      {pdfHref && (
        <PdfLink
          href={pdfHref}
          className="cb job-pdf"
          aria-label={job.status !== "draft" && job.hasSentCopy ? `PDF inviato a ${job.clientName}` : `Anteprima PDF di ${job.clientName}`}
        >
          <Icon name="doc" size={18} />
        </PdfLink>
      )}
    </>
  );
}
