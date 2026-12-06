import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { formatEuro } from "@/modules/prezzi/format";
import { loadOverview } from "@/modules/stato/server";
import { TaskTick } from "@/modules/stato/task-tick";

export const metadata = { title: "Attività · Cantiere" };

type Search = Promise<{ vista?: string }>;

export default function TasksPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="page">
      <header className="page-head row">
        <h1>Attività</h1>
      </header>
      <Suspense fallback={<PageSkeleton rows={5} />}>
        <Tasks searchParams={searchParams} />
      </Suspense>
      <BottomNav active="attivita" />
    </main>
  );
}

/** Numero per WhatsApp: solo cifre; un numero italiano senza prefisso prende il 39. */
function whatsappNumber(phone: string): string | null {
  const digits = phone.replace(/[^\d+]/g, "");
  const plus = digits.startsWith("+") || digits.startsWith("00");
  const n = digits.replace(/^\+|^00/, "").replace(/\D/g, "");
  if (n.length < 8) return null;
  return plus ? n : n.startsWith("39") && n.length >= 11 ? n : `39${n}`;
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
  ] = await Promise.all([sessionUser(supabase), loadOverview(supabase, 200)]);
  if (!user) redirect("/login");
  if (!overview) return <p className="error">Non riesco a caricare le attività.</p>;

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
            <h2 className="warn-text">Da risentire</h2>
          </div>
          <ul className="tile group rows">
            {followUps.map((j) => {
              const wa = j.phone ? whatsappNumber(j.phone) : null;
              return (
                <li key={j.inspectionId} className="row-item">
                  <Link href={`/app/sopralluoghi/${j.inspectionId}/preventivo`} className="row-open">
                    <span className="row-text">
                      <span className="row-title">Risentire {j.clientName} per il preventivo</span>
                      <span className="row-sub">
                        {j.address} · inviato {j.daysSinceSent} giorni fa{j.total !== null && ` · ${formatEuro(j.total)}`}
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
                    <Link className="chip action" href={`/app/sopralluoghi/${j.inspectionId}/preventivo`}>
                      Segna l&apos;esito
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {shown.length === 0 && (done || followUps.length === 0) ? (
        <p className="muted empty">
          {done
            ? "Nessuna attività fatta ancora."
            : "Nessuna attività. Quando in un vocale dici “devo richiamare…” compare qui."}
        </p>
      ) : (
        shown.length > 0 && (
          <>
            <div className="sec">
              <h2>Dai sopralluoghi</h2>
            </div>
            <ul className="tile group rows">
              {shown.map((t) => (
                <li key={t.id} className="row-item">
                  <div className="row-line">
                    <TaskTick id={t.id} title={t.title} done={t.done} />
                    <Link href={`/app/sopralluoghi/${t.inspectionId}#item-${t.id}`} className="row-open">
                      <span className="row-text">
                        <span className={t.done ? "row-title done" : "row-title"}>{t.title}</span>
                        <span className="row-sub">
                          {t.clientName} · {t.address}
                          {t.blocksPrice && !t.done && <span className="warn-text"> · blocca il prezzo</span>}
                        </span>
                      </span>
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )
      )}
    </>
  );
}
