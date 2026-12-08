"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { ClientPickerSheet, loadPickData } from "./client-picker";
import { locationColumns, type Coords } from "./location";
import type { PickClient } from "./pick";

/** Apre un sopralluogo vuoto per un cliente: le righe si scrivono a mano, i vocali si aggiungono quando si puo'. */
export async function createInspection(clientId: string, address: string | null, coords: Coords | null): Promise<string | null> {
  const { data, error } = await createClient()
    .from("inspections")
    .insert({ client_id: clientId, address, ...locationColumns(coords) })
    .select("id")
    .single();
  return error || !data ? null : data.id;
}

/**
 * Il + verde della Home: nuovo sopralluogo scritto, senza parlare. Prima il cliente (o "Nuovo cliente"), poi
 * l'indirizzo dei lavori, poi la scheda vuota. Il microfono resta la strada per chi puo' parlare.
 */
export function NewInspectionFab() {
  const router = useRouter();
  const [clients, setClients] = useState<PickClient[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    setError(null);
    setBusy(true);
    const d = await loadPickData();
    setBusy(false);
    if (!d) return setError("Impossibile leggere i clienti. Riprova.");
    setClients(d);
  }

  async function start(clientId: string, address: string | null, coords: Coords | null): Promise<string | null> {
    const id = await createInspection(clientId, address, coords);
    if (!id) return "Impossibile aprire il sopralluogo. Riprova.";
    router.push(`/app/sopralluoghi/${id}`);
    return null;
  }

  return (
    <>
      <button type="button" className="add-fab" aria-label="Nuovo sopralluogo scritto" onClick={() => void open()} disabled={busy}>
        <Icon name="plus" size={30} />
      </button>
      {error && (
        <div className="quick-msg" role="alert" onClick={() => setError(null)}>
          {error}
        </div>
      )}
      {clients && (
        <ClientPickerSheet
          clients={clients}
          title="Per chi è il sopralluogo?"
          onClose={() => setClients(null)}
          onPick={start}
          newClientHref="/app/clienti/nuovo?sopralluogo=1"
          submitLabel="Crea il sopralluogo"
          note="Poi scrivi le righe a mano, o registra quando puoi."
        />
      )}
    </>
  );
}
