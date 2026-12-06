"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";

export type PickClient = { id: string; name: string; sites: { id: string; address: string }[] };

/**
 * "Nuovo sopralluogo" dalla Home: si sceglie il cantiere e si apre il sopralluogo, pronto a registrare.
 * Senza clienti, o per uno nuovo, si passa dalla pagina "Nuovo cliente".
 */
export function NewInspectionButton({ clients }: { clients: PickClient[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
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

  if (sites.length === 0) {
    return (
      <Link href="/app/clienti/nuovo" className="button cta">
        <Icon name="mic" size={22} />
        Nuovo sopralluogo
      </Link>
    );
  }

  return (
    <>
      <button type="button" className="cta" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Icon name="mic" size={22} />
        Nuovo sopralluogo
      </button>
      {open && (
        <Sheet title="Per quale cantiere?" onClose={() => setOpen(false)}>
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
      )}
    </>
  );
}
