import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Clienti · Cantiere" };

export default function ClientsPage() {
  return (
    <main className="page">
      <Link href="/app" className="back">
        ← Indietro
      </Link>
      <h1>Clienti</h1>
      <Link className="button" href="/app/clienti/nuovo">
        Nuovo cliente
      </Link>
      <Suspense fallback={<p>Caricamento…</p>}>
        <ClientList />
      </Suspense>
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
  if (!clients || clients.length === 0) return <p className="muted">Nessun cliente ancora.</p>;

  return (
    <ul className="list">
      {clients.map((c) => (
        <li key={c.id}>
          <Link href={`/app/clienti/${c.id}`} className="card">
            <strong>{c.name}</strong>
            <span className="muted">{c.sites?.[0]?.address ?? "Nessun cantiere"}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
