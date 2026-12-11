"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import type { PriceLevel } from "@/modules/preventivo/price-view";
import { VAT_RATES, type GroupMode } from "@/modules/preventivo/types";
import { ViewChoice } from "@/modules/preventivo/view-choice";

type Props = {
  ownerId: string;
  initial: {
    vatRate: number;
    groupMode: GroupMode;
    priceLevel: PriceLevel;
    includedNotes: string | null;
    excludedNotes: string | null;
    conditions: string | null;
    signature: boolean;
  };
};

const text = (v: FormDataEntryValue | null) => String(v ?? "").trim() || null;

/**
 * Come nasce ogni preventivo: IVA, come vede i prezzi il cliente, compreso e non compreso, condizioni, firma.
 * Si copiano nel preventivo quando nasce; per un cliente diverso si cambiano dal pannello d'invio.
 */
export function DefaultsForm({ ownerId, initial }: Props) {
  const refreshData = useRefreshData();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [mode, setMode] = useState<GroupMode>(initial.groupMode);
  const [level, setLevel] = useState<PriceLevel>(initial.priceLevel);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const f = new FormData(e.currentTarget);
    const rate = Number(f.get("vat"));
    if (!(VAT_RATES as readonly number[]).includes(rate)) return setMessage({ ok: false, text: "Seleziona un'aliquota." });
    const { error } = await createClient()
      .from("profiles")
      .update({
        default_vat_rate: rate,
        default_group_mode: mode,
        default_price_view: mode === "none" && level === "groups" ? "items" : level,
        default_included_notes: text(f.get("included")),
        default_excluded_notes: text(f.get("excluded")),
        default_conditions: text(f.get("conditions")),
        pdf_signature: f.get("signature") === "on",
      })
      .eq("owner_id", ownerId);
    if (error) return setMessage({ ok: false, text: "Impossibile salvare. Riprova." });
    setMessage({ ok: true, text: "Salvato. Vale per i nuovi preventivi; quelli esistenti non cambiano." });
    refreshData();
  }

  return (
    <form className="form card" onSubmit={save} noValidate>
      <strong>Come esce ogni nuovo preventivo</strong>
      <label>
        IVA
        <select name="vat" defaultValue={initial.vatRate}>
          {VAT_RATES.map((r) => (
            <option key={r} value={r}>
              {r}%
            </option>
          ))}
        </select>
      </label>
      <ViewChoice mode={mode} level={level} onMode={setMode} onLevel={setLevel} />
      <label>
        Compreso nel prezzo
        <textarea name="included" rows={2} defaultValue={initial.includedNotes ?? ""} placeholder="es. pulizia finale, smaltimento dei materiali" />
      </label>
      <label>
        Non compreso
        <textarea name="excluded" rows={2} defaultValue={initial.excludedNotes ?? ""} placeholder="es. opere murarie, pratiche comunali" />
      </label>
      <label>
        Condizioni (validità, acconto, pagamento…)
        <textarea name="conditions" rows={4} defaultValue={initial.conditions ?? ""} placeholder="es. Validità 30 giorni. Acconto 30%, saldo a fine lavori." />
      </label>
      <label className="check-row">
        <span>
          Spazio per la firma di accettazione nel PDF
        </span>
        <input type="checkbox" name="signature" defaultChecked={initial.signature} />
      </label>
      <span className="muted">Applicate a ogni nuovo preventivo; modificabili prima dell&apos;invio.</span>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "muted" : "error"}>
          {message.text}
        </p>
      )}
      <button type="submit" className="btn">
        Salva
      </button>
    </form>
  );
}
