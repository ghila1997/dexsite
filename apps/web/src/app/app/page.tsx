import Link from "next/link";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { Icon } from "@/modules/aspetto/icons";

export const metadata = { title: "Cantiere" };

export default function AppPage() {
  return (
    <main className="page">
      <Suspense fallback={<PageSkeleton hero />}>
        <Home />
      </Suspense>
      <BottomNav active="home" />
    </main>
  );
}

function greeting(now: Date): string {
  const h = Number(new Intl.DateTimeFormat("it-IT", { hour: "numeric", hour12: false, timeZone: "Europe/Rome" }).format(now));
  return h < 13 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera";
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}

async function Home() {
  const supabase = await createClient();
  // Tutto in parallelo: ogni attesa in fila e' un viaggio in piu' fino al database.
  const [
    {
      data: { user },
    },
    { data: profile },
    { data: recent },
    { count: openCount },
    { count: clientCount },
  ] = await Promise.all([
    sessionUser(supabase),
    supabase.from("profiles").select("business_name").maybeSingle(),
    supabase
      .from("inspections")
      .select("id, status, started_at, sites(address, clients(name))")
      .order("started_at", { ascending: false })
      .limit(6),
    supabase.from("inspections").select("id", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("clients").select("id", { count: "exact", head: true }),
  ]);
  if (!user) redirect("/login");

  const open = openCount ?? 0;

  return (
    <>
      <header className="page-head">
        <span className="muted">{greeting(new Date())}</span>
        <h1>{profile?.business_name || "Cantiere"}</h1>
      </header>

      <section className="tile hero">
        <span className="label">Sopralluoghi aperti</span>
        <strong className="big num">{open}</strong>
        <div className="stats">
          <div className="stat">
            <b className="num">{clientCount ?? 0}</b>
            <span>clienti</span>
          </div>
          <div className="stat">
            <b className="num">{recent?.length ?? 0}</b>
            <span>recenti</span>
          </div>
          <Link href="/app/clienti/nuovo" className="stat stat-link">
            <span className="cb acc">
              <Icon name="plus" />
            </span>
            <span>nuovo cliente</span>
          </Link>
        </div>
      </section>

      <div className="sec">
        <h2>Ultimi sopralluoghi</h2>
        <Link href="/app/clienti">Tutti i clienti</Link>
      </div>

      {!recent || recent.length === 0 ? (
        <p className="muted empty">
          Nessun sopralluogo ancora. Apri un cliente e tocca &quot;Inizia sopralluogo&quot;.
        </p>
      ) : (
        <ul className="tile group rows">
          {recent.map((i) => {
            const name = i.sites?.clients?.name ?? "Cliente";
            return (
              <li key={i.id}>
                <Link href={`/app/sopralluoghi/${i.id}`} className="row-open">
                  <span className="av" aria-hidden="true">
                    {initials(name)}
                  </span>
                  <span className="row-text">
                    <span className="row-title">{name}</span>
                    <span className="row-sub">
                      {i.sites?.address} · {new Date(i.started_at).toLocaleDateString("it-IT")}
                    </span>
                  </span>
                  <span className={i.status === "open" ? "status on" : "status"}>{i.status === "open" ? "aperto" : "chiuso"}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
