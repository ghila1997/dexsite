import Link from "next/link";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { AddSiteForm } from "@/modules/clients/add-site-form";
import { StartInspectionButton } from "@/modules/clients/start-inspection-button";
import { Icon } from "@/modules/aspetto/icons";

export const metadata = { title: "Cliente · Cantiere" };

export default function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="page">
      <Suspense fallback={<PageSkeleton hero rows={2} />}>
        <ClientDetail params={params} />
      </Suspense>
      <BottomNav active="clienti" />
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
      <header className="topbar">
        <Link href="/app/clienti" className="cb" aria-label="Indietro: Clienti">
          <Icon name="back" />
        </Link>
        <div className="ttl">
          {client.name}
          <small>{[client.phone, client.email].filter(Boolean).join(" · ") || "Nessun contatto salvato"}</small>
        </div>
        <span className="cb-space" />
      </header>
      {client.notes && <p className="muted">{client.notes}</p>}

      {sites.map((site) => {
        const inspections = [...(site.inspections ?? [])].sort((a, b) => b.started_at.localeCompare(a.started_at));
        return (
          <section key={site.id} className="tile stack">
            <div className="row">
              <Icon name="pin" />
              <strong>{site.address}</strong>
            </div>
            {inspections.length > 0 && (
              <ul className="rows">
                {inspections.map((i) => (
                  <li key={i.id}>
                    <Link href={`/app/sopralluoghi/${i.id}`} className="row-open">
                      <span className="row-text">
                        <span className="row-title">Sopralluogo del {new Date(i.started_at).toLocaleDateString("it-IT")}</span>
                      </span>
                      <span className={i.status === "open" ? "status on" : "status"}>{i.status === "open" ? "aperto" : "chiuso"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <StartInspectionButton siteId={site.id} />
          </section>
        );
      })}

      <div className="tile">
        <AddSiteForm clientId={client.id} />
      </div>
    </>
  );
}
