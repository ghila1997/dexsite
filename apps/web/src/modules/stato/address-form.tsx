"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/modules/aspetto/icons";
import { AddressInput, type PickedPlace } from "./address-input";
import { addressAt, locate, POOR_ACCURACY_M, type Coords, type LocateError } from "./location";
import { norm } from "./pick";

type Status = { kind: "idle" } | { kind: "locating"; accuracy: number | null } | { kind: "geocoding" } | { kind: "note"; text: string; warn: boolean };

const LOCATE_ERRORS: Record<LocateError, string> = {
  unsupported: "Questo telefono non dà la posizione: scrivi l'indirizzo.",
  denied: "Posizione non permessa. Attivala nelle impostazioni del telefono per Safari, poi riprova.",
  unavailable: "Posizione non trovata. Riprova da fuori, o scrivi l'indirizzo.",
};

/**
 * Indirizzo dei lavori: un campo gia' scritto (proposto), "Usa la mia posizione" (GPS + indirizzo da Google, con il
 * punto esatto salvato per la mappa) e, sotto, gli indirizzi gia' usati con quel cliente da toccare.
 * Si puo' lasciare vuoto e scriverlo dopo. Correggere il testo a mano tiene il punto (di solito si sistema il
 * civico); scegliere un altro indirizzo lo toglie, altrimenti la mappa porterebbe nel posto sbagliato.
 */
export function AddressForm({
  initial,
  initialCoords = null,
  choices,
  busy,
  submitLabel,
  onSubmit,
}: {
  initial: string;
  initialCoords?: Coords | null;
  choices: string[];
  busy: boolean;
  submitLabel: string;
  onSubmit: (address: string | null, coords: Coords | null) => void;
}) {
  const [address, setAddress] = useState(initial);
  const [coords, setCoords] = useState<Coords | null>(initialCoords);
  // Il punto viene da un suggerimento di Maps: cambiando il testo non vale piu' (quello del GPS invece resta).
  const [fromMaps, setFromMaps] = useState(false);
  // Scritto a mano e non scelto tra i suggerimenti: lo si dice, sotto il campo.
  const [typed, setTyped] = useState(false);
  const [suggestOn, setSuggestOn] = useState(true);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const stop = useRef<(() => void) | null>(null);
  const same = (a: string) => norm(a).replace(/[.,]/g, "") === norm(address).replace(/[.,]/g, "");
  const working = status.kind === "locating" || status.kind === "geocoding";

  useEffect(() => () => stop.current?.(), []);

  async function takePosition() {
    setStatus({ kind: "locating", accuracy: null });
    const run = locate((c) => setStatus({ kind: "locating", accuracy: c.accuracy }));
    stop.current = run.cancel;
    let fix: Coords;
    try {
      fix = await run.done;
    } catch (e) {
      stop.current = null;
      return setStatus({ kind: "note", text: LOCATE_ERRORS[(e as LocateError) ?? "unavailable"] ?? LOCATE_ERRORS.unavailable, warn: true });
    }
    stop.current = null;
    setCoords(fix);
    setFromMaps(false);
    setTyped(false);
    setStatus({ kind: "geocoding" });
    const found = await addressAt(fix);
    if (!found.ok) return setStatus({ kind: "note", text: `${found.error} Il punto per la mappa è salvato.`, warn: true });
    if (!found.address) return setStatus({ kind: "note", text: "Nessun indirizzo in questo punto: scrivilo a mano. Il punto per la mappa è salvato.", warn: true });
    setAddress(found.address);
    if (fix.accuracy > POOR_ACCURACY_M)
      return setStatus({ kind: "note", text: `Posizione poco precisa (±${fix.accuracy} m): controlla via e numero, meglio da fuori.`, warn: true });
    if (!found.precise) return setStatus({ kind: "note", text: `Numero civico stimato: controllalo (±${fix.accuracy} m).`, warn: true });
    setStatus({ kind: "note", text: `Posizione presa (±${fix.accuracy} m).`, warn: false });
  }

  function choose(a: string) {
    setAddress(a);
    setCoords(null);
    setTyped(false);
    setStatus({ kind: "idle" });
  }

  function typeByHand(text: string) {
    setAddress(text);
    setTyped(true);
    if (fromMaps) {
      setCoords(null);
      setFromMaps(false);
    }
    if (status.kind === "note") setStatus({ kind: "idle" });
  }

  function pickFromMaps(p: PickedPlace) {
    setAddress(p.address);
    setCoords({ lat: p.lat, lng: p.lng, accuracy: 0 });
    setFromMaps(true);
    setTyped(false);
    setStatus(p.precise ? { kind: "idle" } : { kind: "note", text: "Senza numero civico: aggiungilo se lo sai.", warn: true });
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (working) return;
    onSubmit(address.trim() ? address.trim().slice(0, 200) : null, coords);
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <label>
        Indirizzo dei lavori
        <AddressInput value={address} onChange={typeByHand} onPick={pickFromMaps} onUnavailable={() => setSuggestOn(false)} />
      </label>
      {typed && suggestOn && !coords && address.trim().length >= 3 && (
        <p className="locate-note muted">Non verificato su Maps: scegli un suggerimento.</p>
      )}
      <div className="locate-row">
        <button type="button" className="btn ghost small" onClick={() => void takePosition()} disabled={working || busy}>
          <Icon name="pin" size={18} />
          {status.kind === "locating"
            ? status.accuracy === null
              ? "Cerco la posizione…"
              : `Cerco la posizione… ±${status.accuracy} m`
            : status.kind === "geocoding"
              ? "Cerco l'indirizzo…"
              : "Usa la mia posizione"}
        </button>
        {coords && !working && (
          <button type="button" className="link-btn muted" onClick={() => (setCoords(null), setStatus({ kind: "idle" }))}>
            Togli il punto
          </button>
        )}
      </div>
      {status.kind === "note" && (
        <p className={status.warn ? "locate-note warn-text" : "locate-note muted"} role="status">
          {status.text}
        </p>
      )}
      {/* Una sola scelta, gia' scritta nel campo: niente da toccare. */}
      {(choices.length > 1 || (choices.length === 1 && !same(choices[0]))) && (
        <div className="chips-row" aria-label="Indirizzi già usati">
          {choices.map((a) => (
            <button key={a} type="button" className="chip-btn" aria-pressed={same(a)} onClick={() => choose(a)}>
              {a}
            </button>
          ))}
        </div>
      )}
      <button type="submit" className="btn" disabled={busy || working}>
        {busy ? "Salvataggio…" : submitLabel}
      </button>
    </form>
  );
}
