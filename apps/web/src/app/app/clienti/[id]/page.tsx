import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { AddSiteForm } from "@/modules/clients/add-site-form";
import { StartInspectionButton } from "@/modules/clients/start-inspection-button";

export const metadata = { title: "Cliente · Cantiere" };

export default function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="page">
      <Link href="/app/clienti" className="back">
        ← Clienti
      </Link>
      <Suspense fallback={<p>Caricamento…</p>}>
        <ClientDetail params={params} />
      </Suspense>
    </main>
  );
}

async function ClientDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const { data: client } = await supabase
    .from("clients")
    .select("id, name, phone, email, notes, sites(id, address, created_at, inspections(id, status, started_at))")
    .eq("id", id)
    .maybeSingle();
  if (!client) notFound();

  const sites = [...(client.sites ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));

  return (
    <>
      <h1>{client.name}</h1>
      <p className="muted">
        {[client.phone, client.email, client.notes].filter(Boolean).join(" · ") || "Nessun contatto salvato"}
      </p>

      {sites.map((site) => {
        const inspections = [...(site.inspections ?? [])].sort((a, b) => b.started_at.localeCompare(a.started_at));
        return (
          <section key={site.id} className="card stack">
            <strong>{site.address}</strong>
            <StartInspectionButton siteId={site.id} />
            {inspections.length > 0 && (
              <ul className="list">
                {inspections.map((i) => (
                  <li key={i.id}>
                    <Link href={`/app/sopralluoghi/${i.id}`}>
                      Sopralluogo del {new Date(i.started_at).toLocaleDateString("it-IT")} ·{" "}
                      {i.status === "open" ? "aperto" : "chiuso"}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <AddSiteForm clientId={client.id} />
    </>
  );
}
