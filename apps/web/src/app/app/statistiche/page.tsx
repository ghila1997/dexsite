import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { Icon } from "@/modules/aspetto/icons";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { formatEuro } from "@/modules/prezzi/format";
import { computeStats } from "@/modules/stato/overview";
import { loadOverview } from "@/modules/stato/server";
import { LOST_REASON_LABEL } from "@/modules/stato/status";

export const metadata = { title: "Come va · Cantiere" };

export default function StatsPage() {
  return (
    <main className="page">
      <header className="topbar">
        <Link href="/app" className="cb" aria-label="Indietro: Home">
          <Icon name="back" />
        </Link>
        <div className="ttl">Come va</div>
        <span className="cb-space" />
      </header>
      <Suspense fallback={<PageSkeleton hero />}>
        <Stats />
      </Suspense>
    </main>
  );
}

async function Stats() {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    overview,
  ] = await Promise.all([sessionUser(supabase), loadOverview(supabase, 500)]);
  if (!user) redirect("/login");
  if (!overview) return <p className="error">Non riesco a caricare le statistiche.</p>;

  const now = new Date();
  const s = computeStats(overview.jobs, new Date(now.getFullYear(), 0, 1));
  const decided = s.accepted + s.lost;
  const maxReason = Math.max(1, ...s.lostReasons.map((r) => r.count));
  const empty = decided === 0 && s.pendingCount === 0;

  if (empty) {
    return (
      <p className="muted empty">
        Ancora niente da contare. Quando segni un preventivo come inviato, accettato o perso, qui vedi come va il tuo anno.
      </p>
    );
  }

  return (
    <>
      <section className="tile hero stack-sm">
        <span className="label">Lavori presi · {now.getFullYear()}</span>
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
          <span className="label">Risposta in</span>
          <strong className="num metric-n">
            {s.avgResponseDays !== null ? `${String(s.avgResponseDays).replace(".", ",")} giorni` : "—"}
          </strong>
          <span className="muted">in media</span>
        </div>
        <div className="tile metric">
          <span className="label">Lavoro medio</span>
          <strong className="num metric-n">{s.avgJob !== null ? formatEuro(s.avgJob) : "—"}</strong>
          <span className="muted">accettati</span>
        </div>
      </div>

      {s.lostReasons.length > 0 && (
        <section className="tile stack-sm">
          <h2>Perché li perdi</h2>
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
      <p className="muted">Numeri visibili solo a te. Contano i preventivi con risposta dall&apos;inizio dell&apos;anno.</p>
    </>
  );
}
