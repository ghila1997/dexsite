import Link from "next/link";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { Suspense } from "react";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/modules/aspetto/icons";

export const metadata = { title: "Clienti · Cantiere" };

export default function ClientsPage() {
  return (
    <main className="page">
      <header className="page-head row">
        <h1>Clienti</h1>
        <Link className="cb acc push" href="/app/clienti/nuovo" aria-label="Nuovo cliente">
          <Icon name="plus" />
        </Link>
      </header>
      <Suspense fallback={<PageSkeleton />}>
        <ClientList />
      </Suspense>
      <BottomNav active="clienti" />
    </main>
  );
}

async function ClientList() {
  const supabase = await createClient();
  const { data: clients, error } = await supabase
    .from("clients")
    .select("id, name, sites(address)")
    .order("created_at", { ascending: false });

  if (error) return <p className="error">Non riesco a caricare i clienti.</p>;
  if (!clients || clients.length === 0)
    return (
      <div className="tile stack">
        <p className="muted">Nessun cliente ancora.</p>
        <Link className="button" href="/app/clienti/nuovo">
          Nuovo cliente
        </Link>
      </div>
    );

  return (
    <ul className="tile group rows">
      {clients.map((c) => (
        <li key={c.id}>
          <Link href={`/app/clienti/${c.id}`} className="row-open">
            <span className="av" aria-hidden="true">
              {c.name
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((w) => w[0]!.toUpperCase())
                .join("")}
            </span>
            <span className="row-text">
              <span className="row-title">{c.name}</span>
              <span className="row-sub">{c.sites?.[0]?.address ?? "Nessun cantiere"}</span>
            </span>
            <Icon name="next" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
