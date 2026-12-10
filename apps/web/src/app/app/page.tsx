import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { Icon } from "@/modules/aspetto/icons";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { PdfLink } from "@/modules/invio/pdf-link";
import { formatEuro } from "@/modules/prezzi/format";
import { computeStats, type Job } from "@/modules/stato/overview";
import { ProfileLink } from "@/modules/aspetto/profile-button";
import { parseHomeFilter, type HomeFilter } from "@/modules/stato/home-href";
import { HomeTools } from "@/modules/stato/home-tools";
import { NewInspectionFab } from "@/modules/stato/new-inspection-fab";
import { loadOverview, searchInspections } from "@/modules/stato/server";
import { DAY_GROUP_LABEL, dayGroup, relativeDay, type DayGroup } from "@/modules/stato/status";
import { StatusPill } from "@/modules/stato/status-pill";
import { SwipeJobList } from "@/modules/stato/swipe-jobs";
import { TrialBanner } from "@/modules/abbonamento/trial-banner";
import { showStart, startItems } from "@/modules/guida/start";
import { StartCard } from "@/modules/guida/start-card";
import { loadAccess } from "@/modules/abbonamento/server";
import { RATING_PROMPT, showRating } from "@/modules/pareri/rating";
import { RatingCard } from "@/modules/pareri/rating-card";
import { logoUrl } from "@/modules/tu/server";
import { EmptyState } from "@/modules/aspetto/empty-state";

export const metadata = { title: "Dexsite" };

type Search = Promise<{ stato?: string; q?: string }>;

export default function AppPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="page">
      <Suspense fallback={<PageSkeleton hero />}>
        <Home searchParams={searchParams} />
      </Suspense>
      <div className="fab-space" aria-hidden="true" />
      <NewInspectionFab />
      <BottomNav active="home" />
    </main>
  );
}

function greeting(now: Date): string {
  const h = Number(new Intl.DateTimeFormat("it-IT", { hour: "numeric", hour12: false, timeZone: "Europe/Rome" }).format(now));
  return h < 13 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera";
}

async function Home({ searchParams }: { searchParams: Search }) {
  const { stato, q: rawQ } = await searchParams;
  const filter = parseHomeFilter(stato);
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
    access,
    { count: sentQuotes },
    { data: rated },
  ] = await Promise.all([
    sessionUser(supabase),
    loadOverview(supabase, q ? 200 : 60, found ?? undefined),
    supabase.from("profiles").select("first_name, business_name, vat_number, hourly_rate, daily_rate, guide_step, start_hidden, logo_path").maybeSingle(),
    loadAccess(supabase),
    supabase.from("quotes").select("id", { count: "exact", head: true }).neq("status", "draft"),
    supabase.from("feedback").select("id").eq("prompt", RATING_PROMPT).maybeSingle(),
  ]);
  if (!user) redirect("/login");
  if (!overview) return <p className="error">Impossibile caricare i sopralluoghi.</p>;
  // Il logo dell'impresa accanto al nome: e' la sua app. Un viaggio in piu' solo se il logo c'e'.
  const logo = await logoUrl(supabase, profile?.logo_path);

  const now = new Date();
  const start = startItems({
    hasInspection: overview.jobs.length > 0,
    businessName: profile?.business_name ?? null,
    vatNumber: profile?.vat_number ?? null,
    hourlyRate: profile?.hourly_rate ?? null,
    dailyRate: profile?.daily_rate ?? null,
    hasSentQuote: overview.jobs.some((j) => j.status !== "draft"),
  });
  // Cercando, anche quelli da assegnare stanno nell'elenco.
  const unassigned = q ? [] : overview.jobs.filter((j) => j.unassigned);
  const jobs = q ? overview.jobs : overview.jobs.filter((j) => !j.unassigned);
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

  return (
    <>
      <header className="page-head row home-head">
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="home-logo" />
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

      <TrialBanner access={access} now={now} />
      {!q && profile && showStart(profile.guide_step === "finished", profile.start_hidden, start) && <StartCard ownerId={user.id} items={start} />}
      {!q && showRating(sentQuotes ?? 0, Boolean(rated)) && <RatingCard />}

      {!q && (
        <Link href="/app/statistiche" className="tile month">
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
              ),
            }))}
          />
        </>
      )}

      <HomeTools counts={counts} total={jobs.length} />

      {!q && jobs.length === 0 && unassigned.length === 0 ? (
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
