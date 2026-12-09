"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/browser";
import type { Database } from "@/lib/supabase/database.types";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { PRICE_VIEW_LABELS, priceView, priceViewPatch, type PriceView } from "./price-view";
import { conditionsSummary, includedSummary, lookSummary } from "./summary";
import type { QuoteSettings } from "./types";

export type QuoteOptionsProps = {
  quoteId: string;
  ownerId: string;
  settings: QuoteSettings;
  /** I predefiniti del profilo (Impostazioni › Tariffe e ricarichi), per offrire "usa anche per i prossimi". */
  defaults: { includedNotes: string | null; excludedNotes: string | null; conditions: string | null };
  /** Le stanze delle voci (con "Generale" per quelle senza), come sarebbero raggruppate "Per stanza". */
  rooms: { key: string; label: string; totalOnly: boolean }[];
  /** I tipi delle voci (Lavori, Materiali...), come sarebbero raggruppati "Per tipo". */
  kinds: { key: string; label: string; totalOnly: boolean }[];
  excludedCount: number;
  /** Dopo un salvataggio: il PDF va rifatto. */
  onSaved?: () => void;
};

type Kind = "look" | "included" | "conditions";

export const VIEW_HELP: Record<PriceView, string> = {
  items: "Ogni riga con il suo prezzo.",
  room: "Righe raggruppate per ambiente, con il totale di ciascuno. Togli la spunta per mostrare solo il totale.",
  kind: "Righe raggruppate in lavori, materiali e spese, con il totale di ciascuna categoria. Togli la spunta per mostrare solo il totale.",
  total: "Elenco delle righe senza prezzi e totale finale.",
};

const TITLES: Record<Kind, string> = {
  look: "Dettaglio dei prezzi",
  included: "Compreso e non compreso",
  conditions: "Condizioni",
};

function textOrNull(v: FormDataEntryValue | null): string | null {
  const t = String(v ?? "").trim();
  return t === "" ? null : t;
}

/**
 * Le opzioni del preventivo che si toccano di rado, nel pannello d'invio: partono dai predefiniti
 * di Impostazioni › Tariffe e ricarichi e si cambiano qui solo per questo cliente. Ogni riga dice gia' cosa contiene.
 */
export function QuoteOptions(p: QuoteOptionsProps) {
  const [editing, setEditing] = useState<Kind | null>(null);
  const s = p.settings;
  const rows: { kind: Kind; summary: string }[] = [
    { kind: "look", summary: lookSummary(s, p.rooms, p.kinds) },
    { kind: "included", summary: includedSummary(s, p.excludedCount) },
    { kind: "conditions", summary: conditionsSummary(s) },
  ];

  return (
    <div className="quote-options">
      <span className="field-label">Opzioni del preventivo</span>
      <ul className="settings-rows">
        {rows.map((r) => (
          <li key={r.kind}>
            <button type="button" className="settings-row" onClick={() => setEditing(r.kind)}>
              <span className="settings-t">
                <b>{TITLES[r.kind]}</b>
                <span className="muted">{r.summary}</span>
              </span>
              <Icon name="next" size={18} />
            </button>
          </li>
        ))}
      </ul>
      {editing && (
        <Sheet title={TITLES[editing]} onClose={() => setEditing(null)}>
          <EditSheet
            kind={editing}
            {...p}
            onDone={() => {
              setEditing(null);
              p.onSaved?.();
            }}
          />
        </Sheet>
      )}
    </div>
  );
}

function EditSheet({ kind, quoteId, ownerId, settings: s, rooms, kinds, defaults, excludedCount, onDone }: QuoteOptionsProps & { kind: Kind; onDone: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<PriceView>(priceView(s));
  const [roomTotals, setRoomTotals] = useState(rooms);
  const [kindTotals, setKindTotals] = useState(kinds);
  // "Per stanza" ha senso solo se almeno una voce ha una stanza.
  const hasRooms = rooms.some((r) => r.key !== "");

  async function patchQuote(patch: Database["public"]["Tables"]["quotes"]["Update"]) {
    setBusy(true);
    const { error: err } = await createClient().from("quotes").update(patch).eq("id", quoteId);
    setBusy(false);
    if (err) return setError("Impossibile salvare. Riprova.");
    router.refresh();
    onDone();
  }

  async function saveDefault(patch: Database["public"]["Tables"]["profiles"]["Update"]) {
    setError(null);
    setBusy(true);
    const { error: err } = await createClient().from("profiles").update(patch).eq("owner_id", ownerId);
    setBusy(false);
    if (err) return setError("Impossibile salvare il predefinito. Riprova.");
    setNote("Salvato come predefinito per i prossimi preventivi.");
    router.refresh();
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    if (kind === "look") return patchQuote(priceViewPatch(view, s.groupSettings, view === "kind" ? kindTotals : roomTotals));
    if (kind === "included") return patchQuote({ included_notes: textOrNull(f.get("included_notes")), excluded_notes: textOrNull(f.get("excluded_notes")) });
    return patchQuote({ conditions: textOrNull(f.get("conditions")) });
  }

  let fields: ReactNode;
  if (kind === "look") {
    fields = (
      <>
        <div className="tabs fill grid2" role="group" aria-label="Dettaglio dei prezzi nel PDF">
          {(Object.keys(PRICE_VIEW_LABELS) as PriceView[]).map((v) => (
            <button
              key={v}
              type="button"
              className="tab"
              aria-pressed={view === v}
              disabled={v === "room" && !hasRooms && view !== "room"}
              onClick={() => setView(v)}
            >
              {PRICE_VIEW_LABELS[v]}
            </button>
          ))}
        </div>
        <p className="small-note">{VIEW_HELP[view]}</p>
        {(view === "room" || view === "kind") && (
          <div>
            <span className="field-label">Prezzi delle righe</span>
            {(view === "kind" ? kindTotals : roomTotals).map((r) => (
              <label key={r.key} className="check-row">
                <span>
                  {r.label}
                  <span className="muted">{r.totalOnly ? " · solo totale" : " · dettagliato"}</span>
                </span>
                <input
                  type="checkbox"
                  checked={!r.totalOnly}
                  onChange={(e) =>
                    (view === "kind" ? setKindTotals : setRoomTotals)((all) => all.map((x) => (x.key === r.key ? { ...x, totalOnly: !e.target.checked } : x)))
                  }
                />
              </label>
            ))}
          </div>
        )}
        {!hasRooms && view !== "kind" && <p className="small-note">Per raggruppare per ambiente, indica l&apos;ambiente sulle righe.</p>}
      </>
    );
  } else if (kind === "included") {
    fields = (
      <>
        <label>
          Compreso nel prezzo
          <textarea name="included_notes" rows={3} defaultValue={s.includedNotes ?? ""} placeholder="es. smaltimento dei materiali, pulizia finale" />
        </label>
        <label>
          Non compreso
          <textarea name="excluded_notes" rows={3} defaultValue={s.excludedNotes ?? ""} placeholder="es. opere murarie, pratiche comunali" />
        </label>
        {excludedCount > 0 && (
          <p className="small-note">
            {excludedCount === 1 ? "1 riga esclusa compare" : `${excludedCount} righe escluse compaiono`} automaticamente in &quot;Non compreso&quot;.
          </p>
        )}
        {((s.includedNotes ?? "") !== (defaults.includedNotes ?? "") || (s.excludedNotes ?? "") !== (defaults.excludedNotes ?? "")) && (
          <button
            type="button"
            className="link-btn"
            disabled={busy}
            onClick={() => void saveDefault({ default_included_notes: s.includedNotes, default_excluded_notes: s.excludedNotes })}
          >
            Usa come predefiniti
          </button>
        )}
      </>
    );
  } else {
    fields = (
      <>
        <label>
          Condizioni
          <textarea name="conditions" rows={5} defaultValue={s.conditions ?? ""} placeholder="es. Validità 30 giorni. Acconto 30%, saldo a fine lavori." />
        </label>
        {(s.conditions ?? "") !== (defaults.conditions ?? "") && (
          <button type="button" className="link-btn" disabled={busy} onClick={() => void saveDefault({ default_conditions: s.conditions })}>
            Usa come predefinite
          </button>
        )}
      </>
    );
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <h2>{TITLES[kind]}</h2>
      {fields}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {note && (
        <p role="status" className="muted">
          {note}
        </p>
      )}
      <button type="submit" className="btn" disabled={busy}>
        {busy ? "Salvataggio…" : "Salva"}
      </button>
    </form>
  );
}
