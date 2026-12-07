"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { loadPickData, SitePickerSheet, type PickData } from "./site-picker";

export type Suggestion =
  | { kind: "site"; siteId: string; clientName: string; address: string }
  | { kind: "client"; clientId: string; clientName: string; address: string | null }
  | { kind: "new"; name: string | null; address: string | null };

type Props = { inspectionId: string; suggestion: Suggestion | null; waiting: boolean };

/** Assegna (o riassegna) un sopralluogo aperto a un cantiere. Restituisce il messaggio d'errore, o null. */
export async function assignInspection(inspectionId: string, siteId: string): Promise<string | null> {
  const { data: rows, error } = await createClient().from("inspections").update({ site_id: siteId }).eq("id", inspectionId).select("id");
  // Nessuna riga aggiornata = sopralluogo chiuso (non si modifica piu') o non trovato.
  if (error || !rows || rows.length === 0) return "Impossibile assegnarlo. Riprova.";
  return null;
}

/**
 * "Cliente e cantiere" in cima a un sopralluogo nato dal microfono: proposta dell'AI da confermare, "Scegli…",
 * "Nuovo cliente". Su un sopralluogo gia' assegnato "Cambia cliente" sta nel menu «⋯» (inspection-menu.tsx).
 */
export function AssignBox({ inspectionId, suggestion, waiting }: Props) {
  const router = useRouter();
  const [data, setData] = useState<PickData | null>(null);
  // Cliente detto nel vocale con piu' cantieri (o un indirizzo nuovo): il pannello si apre su quel cliente.
  const [start, setStart] = useState<{ clientId: string; newSite: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const newClientHref = `/app/clienti/nuovo?assegna=${inspectionId}`;

  async function assign(siteId: string): Promise<string | null> {
    const err = await assignInspection(inspectionId, siteId);
    if (err) return err;
    setData(null);
    router.refresh();
    return null;
  }

  async function openPicker(from: { clientId: string; newSite: boolean } | null = null) {
    setError(null);
    setStart(from);
    setBusy(true);
    const d = await loadPickData();
    setBusy(false);
    if (!d) return setError("Impossibile leggere i clienti. Riprova.");
    setData(d);
  }

  async function confirm(siteId: string) {
    setError(null);
    setBusy(true);
    const err = await assign(siteId);
    setBusy(false);
    if (err) setError(err);
  }

  const picker = data && (
    <SitePickerSheet
      data={data}
      onClose={() => setData(null)}
      onPick={assign}
      title="Scegli il cliente"
      newClientHref={newClientHref}
      startClientId={start?.clientId}
      startNewSite={start?.newSite}
      startAddress={suggestion?.kind === "client" ? (suggestion.address ?? undefined) : undefined}
    />
  );

  return (
    <section className="tile hero stack assign-box" aria-label="Cliente del sopralluogo">
      <strong>Cliente e cantiere</strong>
      {suggestion?.kind === "site" && (
        <div className="assign-suggest">
          <span className="muted">Rilevato dal vocale:</span>
          <span className="assign-name">
            {suggestion.clientName} · {suggestion.address}
          </span>
          <button type="button" className="btn" onClick={() => void confirm(suggestion.siteId)} disabled={busy}>
            <Icon name="check" /> Conferma
          </button>
        </div>
      )}
      {suggestion?.kind === "client" && (
        <div className="assign-suggest">
          <span className="muted">{suggestion.address ? "Rilevato dal vocale, nuovo cantiere di:" : "Rilevato dal vocale:"}</span>
          <span className="assign-name">{[suggestion.clientName, suggestion.address].filter(Boolean).join(" · ")}</span>
          <button
            type="button"
            className="btn"
            onClick={() => void openPicker({ clientId: suggestion.clientId, newSite: !!suggestion.address })}
            disabled={busy}
          >
            {suggestion.address ? (
              <>
                <Icon name="plus" /> Aggiungi questo cantiere
              </>
            ) : (
              <>
                <Icon name="pin" /> Scegli il cantiere
              </>
            )}
          </button>
        </div>
      )}
      {suggestion?.kind === "new" && (
        <div className="assign-suggest">
          <span className="muted">Rilevato dal vocale, nuovo cliente:</span>
          <span className="assign-name">{[suggestion.name, suggestion.address].filter(Boolean).join(" · ")}</span>
          <a className="btn" href={newClientHref}>
            <Icon name="plus" /> Crea questo cliente
          </a>
        </div>
      )}
      {!suggestion && <span className="muted">{waiting ? "Ricerca del cliente nel vocale…" : "Assegna il sopralluogo a un cliente, anche in seguito."}</span>}
      <div className="assign-acts">
        <button type="button" className={suggestion ? "btn ghost" : "btn"} onClick={() => void openPicker(null)} disabled={busy}>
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
      {picker}
    </section>
  );
}

/**
 * Sopralluogo assegnato dall'elaborazione perche' nel vocale c'era un cliente con un solo cantiere possibile:
 * lo si dice, e "Cambia" apre la scelta se ha sbagliato. Solo mentre il sopralluogo e' aperto.
 */
export function FromVoiceNote({ inspectionId, clientName, address }: { inspectionId: string; clientName: string; address: string }) {
  const router = useRouter();
  const [data, setData] = useState<PickData | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    setError(null);
    const d = await loadPickData();
    if (!d) return setError("Impossibile leggere i clienti. Riprova.");
    setData(d);
  }

  return (
    <section className="tile from-voice" aria-label="Cliente rilevato dal vocale">
      <span className="from-voice-t">
        <span className="muted">Rilevato dal vocale:</span> {clientName} · {address}
      </span>
      <button type="button" className="btn small ghost" onClick={() => void open()}>
        Cambia
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {data && (
        <SitePickerSheet
          data={data}
          title="Scegli il cliente"
          newClientHref={`/app/clienti/nuovo?assegna=${inspectionId}`}
          onClose={() => setData(null)}
          onPick={async (siteId) => {
            const err = await assignInspection(inspectionId, siteId);
            if (err) return err;
            setData(null);
            router.refresh();
            return null;
          }}
        />
      )}
    </section>
  );
}
