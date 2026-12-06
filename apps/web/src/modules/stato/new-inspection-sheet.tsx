"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Sheet } from "@/modules/aspetto/sheet";

export type PickClient = { id: string; name: string; sites: { id: string; address: string }[] };

/** Cantieri tra cui scegliere, dal cliente creato per ultimo. */
export async function loadPickClients(): Promise<PickClient[] | null> {
  const { data, error } = await createClient().from("clients").select("id, name, sites(id, address)").order("created_at", { ascending: false });
  if (error) return null;
  return (data ?? []).map((c) => ({ id: c.id, name: c.name, sites: c.sites ?? [] }));
}

/**
 * "Per quale cantiere?": si sceglie il cantiere e si apre il sopralluogo, pronto a registrare.
 * Per un cliente nuovo si passa dalla pagina "Nuovo cliente".
 */
export function NewInspectionSheet({ clients, onClose }: { clients: PickClient[]; onClose: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sites = clients.flatMap((c) => c.sites.map((s) => ({ ...s, clientName: c.name })));

  async function start(siteId: string) {
    setError(null);
    setBusy(siteId);
    const { data, error: err } = await createClient().from("inspections").insert({ site_id: siteId }).select("id").single();
    if (err || !data) {
      setBusy(null);
      return setError("Non riesco ad aprire il sopralluogo. Riprova.");
    }
    router.push(`/app/sopralluoghi/${data.id}`);
  }

  return (
    <Sheet title="Per quale cantiere?" onClose={onClose}>
      <h2>Per quale cantiere?</h2>
      <ul className="rows">
        {sites.map((s) => (
          <li key={s.id}>
            <button type="button" className="row-open" onClick={() => void start(s.id)} disabled={busy !== null}>
              <span className="row-text">
                <span className="row-title">{s.clientName}</span>
                <span className="row-sub">{s.address}</span>
              </span>
              <span className="muted">{busy === s.id ? "Apertura…" : ""}</span>
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <Link href="/app/clienti/nuovo" className="button secondary-link">
        Nuovo cliente
      </Link>
    </Sheet>
  );
}
