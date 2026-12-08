"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { AddressForm } from "./address-form";
import { addressAt, locate, locationColumns, POOR_ACCURACY_M, type Coords, type LocateError } from "./location";

const LOCATE_ERRORS: Record<LocateError, string> = {
  unsupported: "Questo telefono non dà la posizione: scrivi l'indirizzo.",
  denied: "Posizione non permessa. Attivala nelle impostazioni del telefono per Safari, poi riprova.",
  unavailable: "Posizione non trovata. Riprova da fuori, o scrivi l'indirizzo.",
};

type Found = { address: string; coords: Coords | null; note: string | null; warn: boolean };

/**
 * In cima a un sopralluogo senza indirizzo (di solito nato dal microfono): "Sono qui" prende la posizione del
 * telefono e propone l'indirizzo da confermare; "Scrivilo" apre il campo con i suggerimenti di Maps.
 */
export function HereBox({ inspectionId }: { inspectionId: string }) {
  const router = useRouter();
  const [locating, setLocating] = useState<{ accuracy: number | null } | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stop = useRef<(() => void) | null>(null);

  useEffect(() => () => stop.current?.(), []);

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

  async function save(address: string | null, coords: Coords | null) {
    setBusy(true);
    const { data, error: err } = await createClient()
      .from("inspections")
      .update({ address, ...locationColumns(coords) })
      .eq("id", inspectionId)
      .select("id");
    setBusy(false);
    if (err || !data || data.length === 0) return setError("Impossibile salvare l'indirizzo. Riprova.");
    setFound(null);
    router.refresh();
  }

  return (
    <section className="tile hero stack here-box" aria-label="Indirizzo del sopralluogo">
      <div className="here-head">
        <span className="here-pin" aria-hidden="true">
          <Icon name="pin" size={20} />
        </span>
        <div>
          <strong>Sei sul posto?</strong>
          <p className="muted">Salva dove sei adesso: l&apos;indirizzo e il punto esatto su Maps restano in questo sopralluogo.</p>
        </div>
      </div>
      <div className="here-acts">
        <button type="button" className="btn" onClick={() => void here()} disabled={!!locating}>
          {locating ? (locating.accuracy === null ? "Cerco la posizione…" : `Cerco… ±${locating.accuracy} m`) : "Sono qui"}
        </button>
        <button type="button" className="btn ghost" onClick={() => setFound({ address: "", coords: null, note: null, warn: false })} disabled={!!locating}>
          Scrivilo
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {found && (
        <Sheet title="Indirizzo dei lavori" onClose={() => setFound(null)}>
          <h2>Indirizzo dei lavori</h2>
          {found.note && <p className={found.warn ? "locate-note warn-text" : "locate-note muted"}>{found.note}</p>}
          <AddressForm initial={found.address} initialCoords={found.coords} choices={[]} busy={busy} submitLabel="Salva" onSubmit={(a, c) => void save(a, c)} />
        </Sheet>
      )}
    </section>
  );
}
