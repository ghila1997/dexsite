"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { formatEuro, parseDecimal } from "@/modules/prezzi/format";
import { discountForTarget, discountFromPct, totalsWith } from "./final-price";
import { VAT_RATES, type VatRate } from "./types";

type Props = {
  quoteId: string;
  clientName: string | null;
  /** Totale delle voci prima dello sconto. */
  subtotal: number;
  discount: number;
  vatRate: VatRate;
  /** Il numero grande del riquadro (imponibile). */
  children: React.ReactNode;
};

type Mode = "excl" | "incl" | "pct";

/** "1.500" scritto all'italiana e' mille e cinquecento, non 1,5. */
function parseAmount(text: string): number | null | undefined {
  const t = text.trim().replace(/\s/g, "").replace(/€/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return parseDecimal(t.replace(/\./g, ""));
  return parseDecimal(t);
}

const pctText = (r: number) => `${new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 }).format(r * 100)}%`;

/** Il prezzo finale: si scrive la cifra che si vuole chiedere e lo sconto si calcola da solo. Qui anche l'IVA del lavoro. */
export function FinalPriceButton({ quoteId, clientName, subtotal, discount, vatRate, children, className }: Props & { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* Con una classe propria e' un pulsante normale, con il suo testo; senza, il numero con la matita. */}
      <button type="button" className={className ?? "final-price-btn"} onClick={() => setOpen(true)} aria-label={className ? undefined : "Cambia prezzo finale, sconto e IVA"}>
        {children}
        {!className && (
          <span className="cb small-cb" aria-hidden="true">
            <Icon name="edit" size={16} />
          </span>
        )}
      </button>
      {open && (
        <Sheet title="Prezzo finale" onClose={() => setOpen(false)}>
          <FinalPriceForm quoteId={quoteId} clientName={clientName} subtotal={subtotal} discount={discount} vatRate={vatRate} onDone={() => setOpen(false)} />
        </Sheet>
      )}
    </>
  );
}

function FinalPriceForm({ quoteId, clientName, subtotal, discount, vatRate: startVat, onDone }: Omit<Props, "children"> & { onDone: () => void }) {
  const refreshData = useRefreshData();
  const [mode, setMode] = useState<Mode>("excl");
  const [vat, setVat] = useState<VatRate>(startVat);
  const start = totalsWith(subtotal, discount, startVat);
  const [text, setText] = useState(discount > 0 ? String(start.taxable).replace(".", ",") : "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function switchMode(m: Mode) {
    setMode(m);
    setText("");
    setError(null);
  }

  // Anteprima: cosa succede con quello che e' scritto ora.
  const value = parseAmount(text);
  let preview: { discount: number; pct: number; taxable: number; vat: number; total: number } | null = null;
  let problem: string | null = null;
  if (value === undefined) problem = "Importo non valido (es. 1500 o 1.500,00).";
  else if (value === null) preview = { ...totalsWith(subtotal, discount, vat), pct: subtotal > 0 ? Math.min(discount, subtotal) / subtotal : 0 };
  else if (mode === "pct") {
    const d = discountFromPct(subtotal, value);
    if (d === null) problem = "Percentuale non valida: da 0 a 100.";
    else preview = { ...totalsWith(subtotal, d, vat), pct: value / 100 };
  } else {
    const r = discountForTarget(subtotal, value, vat, mode === "incl");
    if (r.ok) preview = r;
    else problem = r.reason === "above" ? "Importo superiore al subtotale: per aumentarlo modifica le righe." : "Importo non valido (es. 1500).";
  }

  async function save(patch: { discount: number | null; vat_rate: VatRate }) {
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().from("quotes").update(patch).eq("id", quoteId);
    setBusy(false);
    if (err) return setError("Impossibile salvare. Riprova.");
    refreshData();
    onDone();
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (problem || !preview) return setError(problem ?? "Indica l'importo.");
    void save({ discount: preview.discount > 0 ? preview.discount : null, vat_rate: vat });
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <h2>Quanto chiedi{clientName ? ` a ${clientName}` : ""}?</h2>
      <p className="muted">
        Subtotale {formatEuro(subtotal)}. La differenza dall&apos;importo indicato viene applicata come sconto.
      </p>
      <div className="tabs fill" role="group" aria-label="Cosa scrivi">
        <button type="button" className="tab" aria-pressed={mode === "excl"} onClick={() => switchMode("excl")}>
          IVA esclusa
        </button>
        <button type="button" className="tab" aria-pressed={mode === "incl"} onClick={() => switchMode("incl")}>
          IVA inclusa
        </button>
        <button type="button" className="tab" aria-pressed={mode === "pct"} onClick={() => switchMode("pct")}>
          Sconto %
        </button>
      </div>
      <label className="amount-field">
        <input autoFocus
          aria-label={mode === "pct" ? "Sconto in percentuale" : "Prezzo finale in euro"}
          value={text} onChange={(e) => setText(e.target.value)} inputMode="decimal" placeholder={mode === "pct" ? "es. 10" : "es. 1500"} />
        <span className="muted">{mode === "pct" ? "%" : "€"}</span>
      </label>

      <div className="stack-xs">
        <span className="field-label">Aliquota IVA</span>
        <div className="tabs fill" role="group" aria-label="IVA">
          {VAT_RATES.map((r) => (
            <button key={r} type="button" className="tab" aria-pressed={vat === r} onClick={() => setVat(r)}>
              {r}%
            </button>
          ))}
        </div>
      </div>

      {preview && (
        <div className="price-preview">
          <div className="pl">
            <span className="muted">Subtotale</span>
            <span className="num">{formatEuro(subtotal)}</span>
          </div>
          {preview.discount > 0 && (
            <div className="pl accent">
              <span>Sconto {pctText(preview.pct)}</span>
              <span className="num">− {formatEuro(preview.discount)}</span>
            </div>
          )}
          <div className="pl">
            <span className="muted">IVA {vat}%</span>
            <span className="num">{formatEuro(preview.vat)}</span>
          </div>
          <div className="pl strong">
            <span>Totale IVA inclusa</span>
            <span className="num">{formatEuro(preview.total)}</span>
          </div>
        </div>
      )}
      {(error ?? (text.trim() ? problem : null)) && (
        <p role="alert" className="error">
          {error ?? problem}
        </p>
      )}

      <button type="submit" className="btn" disabled={busy}>
        {busy ? "Salvataggio…" : "Salva"}
      </button>
      {discount > 0 && (
        <button type="button" className="link-btn danger" disabled={busy} onClick={() => void save({ discount: null, vat_rate: vat })}>
          Rimuovi lo sconto
        </button>
      )}
    </form>
  );
}
