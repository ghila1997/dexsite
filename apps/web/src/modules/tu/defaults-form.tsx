"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { VIEW_HELP } from "@/modules/preventivo/quote-options";
import { PRICE_VIEW_LABELS, type PriceView } from "@/modules/preventivo/price-view";
import { VAT_RATES } from "@/modules/preventivo/types";

type Props = {
  ownerId: string;
  initial: {
    vatRate: number;
    priceView: PriceView;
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
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [view, setView] = useState<PriceView>(initial.priceView);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const f = new FormData(e.currentTarget);
    const rate = Number(f.get("vat"));
    if (!(VAT_RATES as readonly number[]).includes(rate)) return setMessage({ ok: false, text: "Scegli un'aliquota." });
    const { error } = await createClient()
      .from("profiles")
      .update({
        default_vat_rate: rate,
        default_price_view: view,
        default_included_notes: text(f.get("included")),
        default_excluded_notes: text(f.get("excluded")),
        default_conditions: text(f.get("conditions")),
        pdf_signature: f.get("signature") === "on",
      })
      .eq("owner_id", ownerId);
    if (error) return setMessage({ ok: false, text: "Non riesco a salvare. Riprova." });
    setMessage({ ok: true, text: "Salvato. Vale per i prossimi preventivi: quelli già creati restano come sono." });
    router.refresh();
  }

  return (
    <form className="form card" onSubmit={save} noValidate>
      <strong>Ogni nuovo preventivo</strong>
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
      <div className="stack-xs">
        <span className="field-label">Come vede i prezzi il cliente</span>
        <div className="tabs fill grid2" role="group" aria-label="Come vede i prezzi il cliente">
          {(Object.keys(PRICE_VIEW_LABELS) as PriceView[]).map((v) => (
            <button key={v} type="button" className="tab" aria-pressed={view === v} onClick={() => setView(v)}>
              {PRICE_VIEW_LABELS[v]}
            </button>
          ))}
        </div>
        <span className="small-note">{VIEW_HELP[view]}</span>
      </div>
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
          <span className="muted"> · un preventivo firmato vale come accordo</span>
        </span>
        <input type="checkbox" name="signature" defaultChecked={initial.signature} />
      </label>
      <span className="muted">Si copiano in ogni nuovo preventivo. Per un cliente diverso li cambi quando lo invii.</span>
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
