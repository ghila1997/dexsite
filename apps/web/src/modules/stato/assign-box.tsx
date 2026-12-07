"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { loadPickData, SitePickerSheet, type PickData } from "./site-picker";

export type Suggestion =
  | { kind: "site"; siteId: string; clientName: string; address: string }
  | { kind: "new"; name: string | null; address: string | null };

type Props = { inspectionId: string; assigned: boolean; suggestion: Suggestion | null; waiting: boolean };

/**
 * "Di chi è?" in cima a un sopralluogo nato dal microfono: proposta dell'AI da confermare, "Scegli…",
 * "Nuovo cliente". Su un sopralluogo gia' assegnato resta solo "Cambia cliente" (per correggere un errore).
 */
export function AssignBox({ inspectionId, assigned, suggestion, waiting }: Props) {
  const router = useRouter();
  const [data, setData] = useState<PickData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const newClientHref = `/app/clienti/nuovo?assegna=${inspectionId}`;

  async function assign(siteId: string): Promise<string | null> {
    const { data: rows, error: err } = await createClient().from("inspections").update({ site_id: siteId }).eq("id", inspectionId).select("id");
    // Nessuna riga aggiornata = sopralluogo chiuso (non si modifica piu') o non trovato.
    if (err || !rows || rows.length === 0) return "Non riesco ad assegnarlo. Riprova.";
    setData(null);
    router.refresh();
    return null;
  }

  async function openPicker() {
    setError(null);
    setBusy(true);
    const d = await loadPickData();
    setBusy(false);
    if (!d) return setError("Non riesco a leggere i clienti. Riprova.");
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
    <SitePickerSheet data={data} onClose={() => setData(null)} onPick={assign} title="Di chi è?" newClientHref={newClientHref} />
  );

  if (assigned) {
    return (
      <>
        <button type="button" className="link-btn change-client" onClick={() => void openPicker()} disabled={busy}>
          <Icon name="edit" size={16} /> Cambia cliente
        </button>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {picker}
      </>
    );
  }

  return (
    <section className="tile hero stack assign-box" aria-label="Di chi è questo sopralluogo">
      <strong>Di chi è?</strong>
      {suggestion?.kind === "site" && (
        <div className="assign-suggest">
          <span className="muted">Dal vocale sembra:</span>
          <span className="assign-name">
            {suggestion.clientName} · {suggestion.address}
          </span>
          <button type="button" className="btn" onClick={() => void confirm(suggestion.siteId)} disabled={busy}>
            <Icon name="check" /> Conferma
          </button>
        </div>
      )}
      {suggestion?.kind === "new" && (
        <div className="assign-suggest">
          <span className="muted">Dal vocale sembra un cliente nuovo:</span>
          <span className="assign-name">{[suggestion.name, suggestion.address].filter(Boolean).join(" · ")}</span>
          <a className="btn" href={newClientHref}>
            <Icon name="plus" /> Crea questo cliente
          </a>
        </div>
      )}
      {!suggestion && <span className="muted">{waiting ? "Sto ascoltando il vocale per capire di chi è…" : "Scegli il cliente, oppure lascialo per dopo."}</span>}
      <div className="assign-acts">
        <button type="button" className={suggestion ? "btn ghost" : "btn"} onClick={() => void openPicker()} disabled={busy}>
          {suggestion ? "Un altro…" : "Scegli il cliente"}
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
