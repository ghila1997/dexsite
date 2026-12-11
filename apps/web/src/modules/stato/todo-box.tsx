"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { AddressForm } from "./address-form";
import { assignInspection } from "./assign";
import { ClientPickerSheet, loadPickData } from "./client-picker";
import { addressAt, locate, locationColumns, POOR_ACCURACY_M, type Coords, type LocateError } from "./location";
import type { PickClient } from "./pick";
import type { TodoState } from "./todo";

const LOCATE_ERRORS: Record<LocateError, string> = {
  unsupported: "Questo telefono non dà la posizione: scrivi l'indirizzo.",
  denied: "Posizione non permessa. Attivala nelle impostazioni del telefono per Safari, poi riprova.",
  unavailable: "Posizione non trovata. Riprova da fuori, o scrivi l'indirizzo.",
};

type Found = { address: string; coords: Coords | null; note: string | null; warn: boolean };

type Props = {
  inspectionId: string;
  state: TodoState;
  /** Indirizzo gia' salvato (es. con "Sono qui"): resta, con il suo punto, quando si assegna il cliente. */
  address: string | null;
  coords: Coords | null;
};

/**
 * «Da completare» in cima al sopralluogo: prima il cliente, poi il luogo dei lavori. Mentre il vocale e' in lettura
 * solo righe grigie, poi tutto insieme. Completati entrambi sparisce: nome e indirizzo restano sotto il titolo.
 */
export function TodoBox({ inspectionId, state, address, coords }: Props) {
  const refreshData = useRefreshData();
  const [clients, setClients] = useState<PickClient[] | null>(null);
  const [locating, setLocating] = useState<{ accuracy: number | null } | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const newClientHref = `/app/clienti/nuovo?assegna=${inspectionId}`;
  const { client, place } = state;

  useEffect(() => () => stop.current?.(), []);

  async function assign(clientId: string, addr: string | null, c: Coords | null = null): Promise<string | null> {
    const err = await assignInspection(inspectionId, clientId, addr, c);
    if (err) return err;
    setClients(null);
    refreshData();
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

  async function confirmClient(clientId: string, proposed: string) {
    setError(null);
    setBusy(true);
    // Se il posto e' gia' stato salvato sul sopralluogo vale quello (piu' preciso di quanto detto nel vocale).
    const err = address ? await assign(clientId, address, coords) : await assign(clientId, proposed || null);
    setBusy(false);
    if (err) setError(err);
  }

  async function saveAddress(a: string | null, c: Coords | null) {
    setError(null);
    setBusy(true);
    const { data, error: err } = await createClient()
      .from("inspections")
      .update({ address: a, ...locationColumns(c) })
      .eq("id", inspectionId)
      .select("id");
    setBusy(false);
    if (err || !data || data.length === 0) return setError("Impossibile salvare l'indirizzo. Riprova.");
    setFound(null);
    refreshData();
  }

  async function here() {
    setError(null);
    setLocating({ accuracy: null });
    const run = locate((c) => setLocating({ accuracy: c.accuracy }));
    stop.current = run.cancel;
    let fix: Coords;
    try {
      fix = await run.done;
    } catch (e) {
      stop.current = null;
      setLocating(null);
      return setError(LOCATE_ERRORS[e as LocateError] ?? LOCATE_ERRORS.unavailable);
    }
    stop.current = null;
    const got = await addressAt(fix);
    setLocating(null);
    if (!got.ok || !got.address)
      return setFound({ address: "", coords: fix, note: "Indirizzo non trovato: scrivilo tu. Il punto per la mappa è preso.", warn: true });
    const poor = fix.accuracy > POOR_ACCURACY_M;
    setFound({
      address: got.address,
      coords: fix,
      note: poor
        ? `Posizione poco precisa (±${fix.accuracy} m): controlla via e numero.`
        : !got.precise
          ? `Numero civico stimato: controllalo (±${fix.accuracy} m).`
          : `Posizione presa (±${fix.accuracy} m). Controlla e salva.`,
      warn: poor || !got.precise,
    });
  }

  const write = (initial: string) => setFound({ address: initial, coords: null, note: null, warn: false });

  if (state.loading) {
    return (
      <section className="tile todo-box" aria-label="Da completare" aria-busy="true" data-guide="context">
        <p className="todo-reading">
          <span className="todo-spin" aria-hidden="true" />
          Sto leggendo il vocale…
        </p>
        {client && <SkeletonRow />}
        {place && <SkeletonRow />}
      </section>
    );
  }

  return (
    <section className="tile todo-box" aria-label="Da completare">
      <div className="todo-head">
        <span className="todo-kick">Da completare</span>
        {state.failed && <span className="todo-fail">Non sono riuscito a leggere il vocale: scegli tu.</span>}
      </div>

      {client && (
        <div className="todo-row">
          <Icon name="user" size={20} />
          <button type="button" className="todo-text" onClick={() => void openPicker()} disabled={busy} aria-label="Scegli un altro cliente">
            <span className="todo-lab">Cliente</span>
            {client.kind === "none" ? (
              <span className="todo-val todo-none">Nessuno</span>
            ) : (
              <span className="todo-val">
                {client.name}
                {client.kind === "new" && <span className="todo-tag">nuovo</span>}
              </span>
            )}
          </button>
          {client.kind === "known" && (
            <button type="button" className="btn small" onClick={() => void confirmClient(client.clientId, client.address)} disabled={busy} data-guide="client" data-kind="known">
              Conferma
            </button>
          )}
          {client.kind === "new" && (
            <a className="btn small" href={newClientHref} data-guide="client" data-kind="new">
              Crea
            </a>
          )}
          {client.kind === "none" && (
            <button type="button" className="btn small" onClick={() => void openPicker()} disabled={busy} data-guide="client" data-kind="none">
              Scegli <Icon name="next" size={16} />
            </button>
          )}
        </div>
      )}

      {place && (
        <div className="todo-row" data-guide="place" data-kind={place.spoken && !locating ? "spoken" : "none"}>
          <Icon name="pin" size={20} />
          {place.spoken && !locating ? (
            <>
              <button type="button" className="todo-text" onClick={() => write(place.spoken ?? "")} disabled={busy} aria-label="Correggi l'indirizzo">
                <span className="todo-lab">Luogo dei lavori</span>
                <span className="todo-val">{place.spoken}</span>
              </button>
              <button type="button" className="btn ghost small" onClick={() => void saveAddress(place.spoken, null)} disabled={busy}>
                Conferma
              </button>
            </>
          ) : (
            <>
              <span className="todo-text">
                <span className="todo-lab">Luogo dei lavori</span>
                <span className="todo-val todo-none">
                  {locating ? (locating.accuracy === null ? "Cerco la posizione…" : `Cerco… ±${locating.accuracy} m`) : "Non detto"}
                </span>
              </span>
              <button type="button" className="btn ghost small" onClick={() => void here()} disabled={!!locating || busy}>
                Sono qui
              </button>
              <button type="button" className="btn ghost small" onClick={() => write("")} disabled={!!locating || busy}>
                Scrivi
              </button>
            </>
          )}
        </div>
      )}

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
          spokenAddress={place?.spoken ?? undefined}
          currentAddress={address}
          currentCoords={coords}
        />
      )}
      {found && (
        <Sheet title="Indirizzo dei lavori" onClose={() => setFound(null)}>
          <h2>Indirizzo dei lavori</h2>
          {found.note && <p className={found.warn ? "locate-note warn-text" : "locate-note muted"}>{found.note}</p>}
          <div data-guide="address">
            <AddressForm initial={found.address} initialCoords={found.coords} choices={[]} busy={busy} submitLabel="Salva" onSubmit={(a, c) => void saveAddress(a, c)} />
          </div>
        </Sheet>
      )}
    </section>
  );
}

function SkeletonRow() {
  return (
    <div className="todo-row" aria-hidden="true">
      <span className="todo-dot" />
      <span className="sk-lines">
        <span className="sk-line short" />
        <span className="sk-line" />
      </span>
    </div>
  );
}
