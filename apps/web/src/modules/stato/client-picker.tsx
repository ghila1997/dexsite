"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { clientInitials } from "@/modules/clients/contact";
import { AddressForm } from "./address-form";
import type { Coords } from "./location";
import { addressChoices, defaultAddress, filterPickClients, toPickClients, uniqueAddresses, type PickClient } from "./pick";

/** I clienti con i loro indirizzi, letti all'apertura della scelta. */
export async function loadPickData(): Promise<PickClient[] | null> {
  const { data, error } = await createClient().from("clients").select("id, name, address, created_at, inspections(address, started_at)");
  if (error) return null;
  return toPickClients(data ?? []);
}

type PickerProps = {
  clients: PickClient[];
  onClose: () => void;
  /** Cosa fare con il cliente e l'indirizzo scelti. Un messaggio d'errore se non riesce. */
  onPick: (clientId: string, address: string | null, coords: Coords | null) => Promise<string | null>;
  title?: string;
  /** Pagina "Nuovo cliente" (es. con il sopralluogo da assegnare). */
  newClientHref?: string;
  /** Indirizzo detto nel vocale: proposto al posto di quello del cliente. */
  spokenAddress?: string | null;
  /** Indirizzo gia' salvato sul sopralluogo (es. con "Sono qui"): proposto per primo, con il suo punto. */
  currentAddress?: string | null;
  currentCoords?: Coords | null;
  /** Testo del bottone finale. */
  submitLabel?: string;
  /** Riga sotto la scelta dell'indirizzo. */
  note?: string;
};

/**
 * Scelta del cliente: una lista con la ricerca (i piu' usati in cima), poi l'indirizzo dei lavori gia' proposto.
 * In fondo "Nuovo cliente".
 */
export function ClientPickerSheet({
  clients,
  onClose,
  onPick,
  title: firstTitle = "Scegli il cliente",
  newClientHref = "/app/clienti/nuovo",
  spokenAddress,
  currentAddress,
  currentCoords = null,
  submitLabel = "Conferma",
  note,
}: PickerProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [client, setClient] = useState<PickClient | null>(null);

  async function pick(address: string | null, coords: Coords | null) {
    if (!client) return;
    setError(null);
    setBusy(true);
    const err = await onPick(client.id, address, coords);
    if (err) {
      setBusy(false);
      setError(err);
    }
  }

  const title = client ? client.name : firstTitle;

  return (
    <Sheet title={title} onClose={onClose}>
      <div className="row">
        {client && (
          <button type="button" className="cb" aria-label="Indietro" onClick={() => (setError(null), setClient(null))}>
            <Icon name="back" />
          </button>
        )}
        <h2>{title}</h2>
      </div>

      {!client && (
        <>
          {clients.length > 0 && (
            <div className="search">
              <Icon name="search" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cerca per nome o indirizzo" aria-label="Cerca cliente" />
            </div>
          )}
          {clients.length === 0 ? (
            <p className="muted">Nessun cliente.</p>
          ) : (
            <ul className="rows pick-list">
              {filterPickClients(clients, query).map((c) => (
                <li key={c.id} className="pick-row">
                  <button type="button" className="row-open" onClick={() => (setError(null), setClient(c))}>
                    <span className="avatar" aria-hidden="true">
                      {clientInitials(c.name)}
                    </span>
                    <span className="row-text">
                      <span className="row-title">{c.name}</span>
                      <span className="row-sub one-line">{defaultAddress(c) || "Nessun indirizzo"}</span>
                    </span>
                    <Icon name="next" size={18} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="pick-foot">
            {/* Si chiude prima di cambiare pagina: la pagina di prima resta montata e il pannello aperto bloccherebbe i tocchi. */}
            <Link href={newClientHref} className="btn ghost" onClick={onClose} data-guide="new-client">
              Nuovo cliente
            </Link>
          </div>
        </>
      )}

      {client && (
        <>
          <AddressForm
            initial={currentAddress?.trim() || spokenAddress?.trim() || defaultAddress(client)}
            initialCoords={currentAddress?.trim() ? currentCoords : null}
            choices={currentAddress?.trim() ? uniqueAddresses([currentAddress, ...addressChoices(client)]) : addressChoices(client)}
            busy={busy}
            submitLabel={submitLabel}
            onSubmit={(a, c) => void pick(a, c)}
          />
          {note && <p className="muted small-note">{note}</p>}
        </>
      )}

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </Sheet>
  );
}
