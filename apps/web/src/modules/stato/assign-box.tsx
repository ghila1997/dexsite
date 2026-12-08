"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { ClientPickerSheet, loadPickData } from "./client-picker";
import type { Suggestion } from "./hint";
import { locationColumns, type Coords } from "./location";
import type { PickClient } from "./pick";

type Props = {
  inspectionId: string;
  suggestion: Suggestion | null;
  waiting: boolean;
  /** Indirizzo gia' salvato (es. con "Sono qui"): resta, con il suo punto, se non lo si cambia. */
  address?: string | null;
  coords?: Coords | null;
};

/** Assegna (o riassegna) un sopralluogo aperto a un cliente, con l'indirizzo dei lavori. Il messaggio d'errore, o null. */
export async function assignInspection(
  inspectionId: string,
  clientId: string,
  address: string | null,
  coords: Coords | null = null,
): Promise<string | null> {
  const { data: rows, error } = await createClient()
    .from("inspections")
    .update({ client_id: clientId, address, ...locationColumns(coords) })
    .eq("id", inspectionId)
    .select("id");
  // Nessuna riga aggiornata = sopralluogo chiuso (non si modifica piu') o non trovato.
  if (error || !rows || rows.length === 0) return "Impossibile assegnarlo. Riprova.";
  return null;
}

/**
 * "Cliente" in cima a un sopralluogo nato dal microfono: proposta da confermare, "Scegli il cliente",
 * "Nuovo cliente". Su un sopralluogo gia' assegnato "Cambia cliente" sta nel menu «⋯» (inspection-menu.tsx).
 */
export function AssignBox({ inspectionId, suggestion, waiting, address: current = null, coords: currentCoords = null }: Props) {
  const router = useRouter();
  const [clients, setClients] = useState<PickClient[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const newClientHref = `/app/clienti/nuovo?assegna=${inspectionId}`;

  async function assign(clientId: string, address: string | null, coords: Coords | null = null): Promise<string | null> {
    const err = await assignInspection(inspectionId, clientId, address, coords);
    if (err) return err;
    setClients(null);
    router.refresh();
    return null;
  }

  async function openPicker() {
    setError(null);
    setBusy(true);
    const d = await loadPickData();
    setBusy(false);
    if (!d) return setError("Impossibile leggere i clienti. Riprova.");
    setClients(d);
  }

  async function confirm(clientId: string, address: string) {
    setError(null);
    setBusy(true);
    // Se il posto e' gia' stato salvato sul sopralluogo vale quello (piu' preciso di quanto detto nel vocale).
    const err = current ? await assign(clientId, current, currentCoords) : await assign(clientId, address || null);
    setBusy(false);
    if (err) setError(err);
  }

  return (
    <section className="tile hero stack assign-box" aria-label="Cliente del sopralluogo">
      <strong>Cliente</strong>
      {suggestion?.kind === "client" && (
        <div className="assign-suggest">
          <span className="muted">Dal vocale:</span>
          <span className="assign-name">{[suggestion.clientName, current ?? suggestion.address].filter(Boolean).join(" · ")}</span>
          <button type="button" className="btn" onClick={() => void confirm(suggestion.clientId, suggestion.address)} disabled={busy}>
            <Icon name="check" /> Conferma
          </button>
        </div>
      )}
      {suggestion?.kind === "new" && (
        <div className="assign-suggest">
          <span className="muted">Dal vocale, nuovo cliente:</span>
          <span className="assign-name">{[suggestion.name, suggestion.address].filter(Boolean).join(" · ")}</span>
          <a className="btn" href={newClientHref}>
            <Icon name="plus" /> Crea questo cliente
          </a>
        </div>
      )}
      {!suggestion && <span className="muted">{waiting ? "Ricerca del cliente nel vocale…" : "Assegna il sopralluogo a un cliente, anche in seguito."}</span>}
      <div className="assign-acts">
        <button type="button" className={suggestion ? "btn ghost" : "btn"} onClick={() => void openPicker()} disabled={busy}>
          {suggestion ? "Altro cliente…" : "Scegli il cliente"}
        </button>
        {!suggestion && (
          <a className="btn ghost" href={newClientHref}>
            Nuovo cliente
          </a>
        )}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {clients && (
        <ClientPickerSheet
          clients={clients}
          onClose={() => setClients(null)}
          onPick={assign}
          newClientHref={newClientHref}
          spokenAddress={suggestion?.address}
          currentAddress={current}
          currentCoords={currentCoords}
        />
      )}
    </section>
  );
}
