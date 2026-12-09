"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { formatEuro, formatPct } from "@/modules/prezzi/format";
import type { InternalTotals } from "./build";
import { FinalPriceButton } from "./final-price-sheet";
import type { ClientQuote } from "./types";

type Props = {
  totals: InternalTotals;
  /** I conti del preventivo per il cliente: subtotale, sconto, IVA, totale. */
  quote: Pick<ClientQuote, "subtotal" | "discount" | "vatRate" | "vat" | "total">;
  clientName: string | null;
  /** Il preventivo da cui si cambiano prezzo finale, sconto e IVA. */
  quoteId: string;
  /** A destra: lo stato del preventivo. */
  aside?: ReactNode;
  /** Sotto: cosa verificare, quando e' partito. */
  children?: ReactNode;
  /** Preventivo bloccato dopo l'invio: sconto e prezzo finale non si cambiano. */
  locked?: boolean;
};

/** Margine credibile solo con tutti i costi noti (costo orario per la manodopera a tempo, acquisto dei materiali). */
const complete = (t: InternalTotals) => !t.laborWithoutCost && t.missingCost.length === 0;

/**
 * Riepilogo economico in cima alla scheda, solo per l'artigiano: una striscia con imponibile, costi e margine.
 * Toccandola si apre il dettaglio (subtotale, sconto, IVA, totale, costi divisi, margine lordo, sconto e prezzo finale).
 */
export function InternalTotalsCard({ totals: t, quote: q, clientName, quoteId, aside, children, locked = false }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <section className="tile hero summary" aria-label="Riepilogo economico, riservato">
      <div className="sum-row">
        <button type="button" className="sum-open" onClick={() => setOpen(true)} aria-haspopup="dialog">
          <span className="sum-price">
            <strong className="num">{formatEuro(t.taxable)}</strong>
            <span className="muted">IVA esclusa</span>
            <span className="sum-chev" aria-hidden="true">
              <Icon name="next" size={16} />
            </span>
          </span>
          <span className="sum-costs">
            <span>
              <span className="muted">Costi</span> <b className="num">{formatEuro(t.cost)}</b>
            </span>
            {complete(t) ? (
              <span>
                <span className="muted">Margine</span>{" "}
                <b className="num accent">
                  {formatEuro(t.margin)}
                  {t.marginPct !== null ? ` · ${formatPct(t.marginPct)}` : ""}
                </b>
              </span>
            ) : (
              <b className="warn-text">Margine da completare</b>
            )}
          </span>
        </button>
        {aside}
      </div>
      {children}
      {open && (
        <Sheet title="Riepilogo economico" onClose={() => setOpen(false)}>
          <div className="stack">
            <div>
              <h2 className="sheet-h">Riepilogo economico</h2>
              <span className="muted">Riservato: il cliente non lo vede.</span>
            </div>
            <div className="price-lines">
              <Line label="Subtotale" value={q.subtotal} muted />
              {q.discount > 0 && (
                <div className="pl accent">
                  <span>Sconto {new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 }).format((q.discount / q.subtotal) * 100)}%</span>
                  <span className="num">− {formatEuro(q.discount)}</span>
                </div>
              )}
              <Line label="Imponibile" value={t.taxable} strong />
              <Line label={`IVA ${q.vatRate}%`} value={q.vat} muted />
              <Line label="Totale IVA inclusa" value={q.total} strong />
            </div>
            <div className="sum-box price-lines">
              {t.materials > 0 && <Line label="Materiali" value={t.materials} muted />}
              {t.labor > 0 && <Line label="Manodopera (al costo orario)" value={t.labor} muted />}
              {t.expenses > 0 && <Line label="Spese" value={t.expenses} muted />}
              <Line label="Costi stimati" value={t.cost} />
              {complete(t) ? (
                <div className="pl strong accent">
                  <span>Margine lordo</span>
                  <span className="num">
                    {formatEuro(t.margin)}
                    {t.marginPct !== null ? ` · ${formatPct(t.marginPct)}` : ""}
                  </span>
                </div>
              ) : (
                <div className="stack-sm">
                  <b className="warn-text">Margine da completare</b>
                  <span className="muted">
                    {t.laborWithoutCost && "Costo orario non impostato (Impostazioni › Tariffe e ricarichi). "}
                    {t.missingCost.length > 0 && `Senza costo: ${names(t.missingCost)}. Indicalo nella riga (anche 0).`}
                  </span>
                </div>
              )}
            </div>
            {!locked && (
            <FinalPriceButton
              quoteId={quoteId}
              clientName={clientName}
              subtotal={q.subtotal}
              discount={q.discount}
              vatRate={q.vatRate}
              className="btn ghost"
            >
              <Icon name="edit" size={18} /> Sconto e prezzo finale
            </FinalPriceButton>
            )}
          </div>
        </Sheet>
      )}
    </section>
  );
}

function Line({ label, value, muted, strong }: { label: string; value: number; muted?: boolean; strong?: boolean }) {
  return (
    <div className={strong ? "pl strong" : "pl"}>
      <span className={muted ? "muted" : undefined}>{label}</span>
      <span className="num">{formatEuro(value)}</span>
    </div>
  );
}

/** Elenco breve dei nomi: i primi tre, poi "e altre N". */
function names(list: string[]): string {
  const shown = list.slice(0, 3).join(", ");
  return list.length > 3 ? `${shown} e altre ${list.length - 3}` : shown;
}
