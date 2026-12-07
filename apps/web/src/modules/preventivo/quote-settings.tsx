"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/browser";
import type { Database } from "@/lib/supabase/database.types";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { parseDecimal } from "@/modules/prezzi/format";
import { toRounding, type Rounding } from "@/modules/prezzi/pricing";
import { toVatRate } from "./settings";
import { collapsedSummary, conditionsSummary, includedSummary, lookSummary, pricesSummary, vatSummary } from "./summary";
import { VAT_RATES, type ClientGroup, type QuoteSettings, type VatRate } from "./types";

type Props = {
  quoteId: string;
  ownerId: string;
  settings: QuoteSettings;
  /** Il raggruppamento per stanza ha senso solo se almeno una voce ne ha una. */
  hasRooms: boolean;
  defaults: { vatRate: VatRate; conditions: string | null };
  /** I gruppi del preventivo com'e' adesso (per "solo il totale"). */
  groups: Pick<ClientGroup, "key" | "label" | "totalOnly">[];
  excludedCount: number;
  /** A sopralluogo chiuso le righe si vedono subito: e' il momento di sistemarle. */
  startOpen: boolean;
};

type Kind = "prices" | "vat" | "look" | "included" | "conditions";

const VAT_LABELS: Record<VatRate, string> = {
  22: "22% (ordinaria)",
  10: "10% (manutenzione e ristrutturazione abitazioni)",
  4: "4%",
  0: "0% (esente, reverse charge…)",
};

const ROUNDING_LABELS: Record<Rounding, string> = { cent: "Al centesimo", ten_cents: "10 cent", euro: "All'euro" };

const TITLES: Record<Kind, string> = {
  prices: "Prezzi di questo lavoro",
  vat: "IVA e sconto",
  look: "Come appare al cliente",
  included: "Compreso e non compreso",
  conditions: "Condizioni",
};

function textOrNull(v: FormDataEntryValue | null): string | null {
  const t = String(v ?? "").trim();
  return t === "" ? null : t;
}

/**
 * "Prezzi e condizioni" del preventivo: chiusa in una riga durante il sopralluogo, cinque righe
 * a sopralluogo chiuso. Ogni riga dice cosa contiene e apre il suo pannello con solo i suoi campi.
 */
export function QuoteSettingsSection(p: Props) {
  const [open, setOpen] = useState(p.startOpen);
  const [editing, setEditing] = useState<Kind | null>(null);
  const s = p.settings;

  const rows: { kind: Kind; summary: string }[] = [
    { kind: "prices", summary: pricesSummary(s) },
    { kind: "vat", summary: vatSummary(s) },
    { kind: "look", summary: lookSummary(s, p.groups) },
    { kind: "included", summary: includedSummary(s, p.excludedCount) },
    { kind: "conditions", summary: conditionsSummary(s) },
  ];

  return (
    <section className="tile settings-tile" aria-label="Prezzi e condizioni">
      {!open ? (
        <button type="button" className="settings-head" aria-expanded={false} onClick={() => setOpen(true)}>
          <span className="settings-t">
            <b>Prezzi e condizioni</b>
            <span className="muted">{collapsedSummary(s)}</span>
          </span>
          <Icon name="next" size={20} />
        </button>
      ) : (
        <>
          <button type="button" className="settings-head" aria-expanded={true} onClick={() => setOpen(false)}>
            <b className="settings-t">Prezzi e condizioni</b>
            <Icon name="up" size={20} />
          </button>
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
        </>
      )}
      {editing && (
        <Sheet title={TITLES[editing]} onClose={() => setEditing(null)}>
          <EditSheet kind={editing} {...p} onDone={() => setEditing(null)} />
        </Sheet>
      )}
    </section>
  );
}

function EditSheet({ kind, quoteId, ownerId, settings: s, hasRooms, defaults, groups, excludedCount, onDone }: Props & { kind: Kind; onDone: () => void }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rounding, setRounding] = useState<Rounding>(s.rounding);

  async function patchQuote(patch: Database["public"]["Tables"]["quotes"]["Update"]) {
    setBusy(true);
    const { error: err } = await createClient().from("quotes").update(patch).eq("id", quoteId);
    setBusy(false);
    if (err) return setError("Non riesco a salvare. Riprova.");
    router.refresh();
    onDone();
  }

  async function saveDefault(patch: { default_vat_rate?: VatRate; default_conditions?: string | null }) {
    setError(null);
    setBusy(true);
    const { error: err } = await createClient().from("profiles").update(patch).eq("owner_id", ownerId);
    setBusy(false);
    if (err) return setError("Non riesco a salvare il predefinito. Riprova.");
    setNote("Sarà già compilato nei prossimi preventivi.");
    router.refresh();
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    if (kind === "prices") {
      const markup = parseDecimal(String(f.get("material_markup") ?? ""));
      const rate = parseDecimal(String(f.get("hourly_rate") ?? ""));
      const daily = parseDecimal(String(f.get("daily_rate") ?? ""));
      if (markup === undefined || (markup !== null && markup > 1000)) return setError("Il ricarico deve essere una percentuale, es. 0, 20 o 25,5.");
      if (rate === undefined || daily === undefined) return setError("Le tariffe devono essere numeri in euro, es. 40 o 250.");
      return patchQuote({ material_markup: markup, hourly_rate: rate, daily_rate: daily, price_rounding: toRounding(rounding) });
    }
    if (kind === "vat") {
      const discount = parseDecimal(String(f.get("discount") ?? ""));
      if (discount === undefined) return setError("Lo sconto deve essere un numero in euro, es. 50 o 49,90.");
      return patchQuote({ vat_rate: toVatRate(Number(f.get("vat_rate"))), discount });
    }
    if (kind === "look") return patchQuote({ group_mode: f.get("group_mode") === "room" ? "room" : "none" });
    if (kind === "included") return patchQuote({ included_notes: textOrNull(f.get("included_notes")), excluded_notes: textOrNull(f.get("excluded_notes")) });
    return patchQuote({ conditions: textOrNull(f.get("conditions")) });
  }

  async function setTotalOnly(key: string, totalOnly: boolean) {
    setError(null);
    // Si conservano anche le impostazioni dei gruppi dell'altra vista.
    const next = { ...s.groupSettings, [key]: { totalOnly } };
    const { error: err } = await createClient().from("quotes").update({ group_settings: next }).eq("id", quoteId);
    if (err) return setError("Non riesco a salvare. Riprova.");
    router.refresh();
  }

  let fields: ReactNode;
  if (kind === "prices") {
    fields = (
      <>
        <p className="muted">Valgono solo per questo preventivo. I predefiniti li cambi in Tu › Prezzi.</p>
        <label>
          Ricarico sui materiali (%)
          <input name="material_markup" inputMode="decimal" defaultValue={s.markup ?? ""} placeholder="vuoto = al costo" />
        </label>
        <div className="row">
          <label>
            Tariffa a ora (€)
            <input name="hourly_rate" inputMode="decimal" defaultValue={s.hourlyRate ?? ""} placeholder="non impostata" />
          </label>
          <label>
            A giornata (€)
            <input name="daily_rate" inputMode="decimal" defaultValue={s.dailyRate ?? ""} placeholder="non impostata" />
          </label>
        </div>
        <div className="stack-xs">
          <span className="field-label">Arrotonda i prezzi calcolati</span>
          <div className="tabs" role="group" aria-label="Arrotondamento">
            {(Object.keys(ROUNDING_LABELS) as Rounding[]).map((r) => (
              <button key={r} type="button" className="tab" aria-pressed={rounding === r} onClick={() => setRounding(r)}>
                {ROUNDING_LABELS[r]}
              </button>
            ))}
          </div>
        </div>
        <p className="small-note">Il ricarico vale per le voci con prezzo d&apos;acquisto e senza un prezzo scritto; le tariffe per le voci a ore o a giornate. Il cliente vede solo il prezzo finale.</p>
      </>
    );
  } else if (kind === "vat") {
    fields = (
      <>
        <label>
          IVA
          <select name="vat_rate" defaultValue={s.vatRate}>
            {VAT_RATES.map((r) => (
              <option key={r} value={r}>
                {VAT_LABELS[r]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sconto (€, prima dell&apos;IVA)
          <input name="discount" inputMode="decimal" defaultValue={s.discount ?? ""} placeholder="nessuno" />
        </label>
        <p className="small-note">I prezzi delle voci sono IVA esclusa.</p>
        {s.vatRate !== defaults.vatRate && (
          <button type="button" className="link-btn" disabled={busy} onClick={() => void saveDefault({ default_vat_rate: s.vatRate })}>
            Usa IVA {s.vatRate}% per i prossimi preventivi
          </button>
        )}
      </>
    );
  } else if (kind === "look") {
    fields = (
      <>
        <label>
          Raggruppa le voci
          <select name="group_mode" defaultValue={s.groupMode}>
            <option value="none">Tutto insieme</option>
            <option value="room" disabled={!hasRooms && s.groupMode !== "room"}>
              Per stanza o gruppo{!hasRooms ? " (nessuna voce ne ha uno)" : ""}
            </option>
          </select>
        </label>
        {groups.length > 0 && (
          <div className="stack-xs">
            <span className="field-label">Solo il totale, senza i prezzi delle voci</span>
            {groups.map((g) => (
              <label key={g.key} className="inline-label">
                <input type="checkbox" defaultChecked={g.totalOnly} onChange={(e) => void setTotalOnly(g.key, e.target.checked)} />
                {g.label ?? "Tutto il lavoro (a corpo)"}
              </label>
            ))}
          </div>
        )}
        <p className="small-note">Per vedere il risultato: Vedi PDF.</p>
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
            {excludedCount === 1 ? "1 voce esclusa compare" : `${excludedCount} voci escluse compaiono`} da sola in &quot;Non compreso&quot;.
          </p>
        )}
      </>
    );
  } else {
    fields = (
      <>
        <label>
          Condizioni
          <textarea name="conditions" rows={5} defaultValue={s.conditions ?? ""} placeholder="es. 30% all'accettazione, saldo a fine lavori. Validità 30 giorni." />
        </label>
        {(s.conditions ?? "") !== (defaults.conditions ?? "") && (
          <button type="button" className="link-btn" disabled={busy} onClick={() => void saveDefault({ default_conditions: s.conditions })}>
            Usa queste condizioni per i prossimi preventivi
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
