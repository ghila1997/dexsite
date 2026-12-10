import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { ProfileButton } from "@/modules/aspetto/profile-button";
import { TrialBannerLoader } from "@/modules/abbonamento/trial-banner";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { formatEuro } from "@/modules/prezzi/format";
import { loadOverview } from "@/modules/stato/server";
import { romeDay } from "@/modules/stato/due";
import { TaskBoard } from "@/modules/stato/task-board";
import { whatsappNumber } from "@/modules/clients/contact";

export const metadata = { title: "Attività · Dexsite" };

type Search = Promise<{ vista?: string }>;

export default function TasksPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="page">
      <header className="page-head row">
        <h1>Attività</h1>
        <ProfileButton />
      </header>
      <Suspense fallback={null}>
        <TrialBannerLoader />
      </Suspense>
      <Suspense fallback={<PageSkeleton rows={5} />}>
        <Tasks searchParams={searchParams} />
      </Suspense>
      <BottomNav active="attivita" />
    </main>
  );
}

async function Tasks({ searchParams }: { searchParams: Search }) {
  const { vista } = await searchParams;
  const done = vista === "fatte";
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    overview,
    { data: clients },
  ] = await Promise.all([sessionUser(supabase), loadOverview(supabase, 200), supabase.from("clients").select("id, name").order("name")]);
  if (!user) redirect("/login");
  if (!overview) return <p className="error">Impossibile caricare le attività.</p>;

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
                  <Link href={`/app/sopralluoghi/${j.inspectionId}`} className="row-open">
                    <span className="row-text">
                      <span className="row-title">Sollecitare {j.clientName} per il preventivo</span>
                      <span className="row-sub">
                        {j.title ?? j.address} · inviato {j.daysSinceSent} giorni fa{j.total !== null && ` · ${formatEuro(j.total)}`}
                      </span>
                    </span>
                  </Link>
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
                    <Link className="chip action" href={`/app/sopralluoghi/${j.inspectionId}`}>
                      Aggiorna lo stato
                    </Link>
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
        clients={(clients ?? []).map((c) => ({ id: c.id, name: c.name }))}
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
