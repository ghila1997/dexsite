import type { ReactNode } from "react";
import { formatEuro, formatPct } from "@/modules/prezzi/format";
import type { InternalTotals } from "./build";
import { FinalPriceButton } from "./final-price-sheet";
import type { ClientQuote } from "./types";

type Props = {
  totals: InternalTotals;
  /** I conti del preventivo per il cliente: voci, sconto, IVA, totale. */
  quote: Pick<ClientQuote, "subtotal" | "discount" | "vatRate" | "vat" | "total">;
  clientName: string | null;
  /** Il preventivo da cui si cambiano prezzo finale, sconto e IVA (toccando il numero grande). */
  quoteId: string;
  /** In alto a destra: lo stato del preventivo. */
  aside?: ReactNode;
  /** Sotto il margine: cosa controllare, quando e' partito. */
  children?: ReactNode;
};

/**
 * Il totale in alto nella scheda: quanto chiedi (IVA esclusa), con voci, sconto, IVA e quanto paga il cliente;
 * sotto, solo per l'artigiano, costi e margine (mai nel preventivo).
 */
export function InternalTotalsCard({ totals: t, quote: q, clientName, quoteId, aside, children }: Props) {
  const pct = q.subtotal > 0 ? q.discount / q.subtotal : 0;
  return (
    <section className="tile hero totals" aria-label="Totale e margine, solo per te">
      <div className="hero-top">
        <span className="label">Al cliente, IVA esclusa · solo per te</span>
        {aside}
      </div>
      <FinalPriceButton quoteId={quoteId} clientName={clientName} subtotal={q.subtotal} discount={q.discount} vatRate={q.vatRate}>
        <strong className="big num">{formatEuro(t.taxable)}</strong>
      </FinalPriceButton>
      {q.subtotal > 0 && (
        <div className="price-lines">
          <div className="pl">
            <span className="muted">Voci</span>
            <span className="num">{formatEuro(q.subtotal)}</span>
          </div>
          {q.discount > 0 && (
            <div className="pl accent">
              <span>Sconto {new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 }).format(pct * 100)}%</span>
              <span className="num">− {formatEuro(q.discount)}</span>
            </div>
          )}
          <div className="pl">
            <span className="muted">IVA {q.vatRate}%</span>
            <span className="num">{formatEuro(q.vat)}</span>
          </div>
          <div className="pl strong">
            <span>Paga {clientName ?? "il cliente"}</span>
            <span className="num">{formatEuro(q.total)}</span>
          </div>
        </div>
      )}
      <div className="hl">
        {!t.laborWithoutCost && (
          <span className="accent">
            Margine {t.marginPct !== null ? formatPct(t.marginPct) : ""} · {formatEuro(t.margin)}
          </span>
        )}
        <span className="muted">
          {t.laborWithoutCost
            ? `Costi dei materiali ${formatEuro(t.cost)}`
            : `Costi ${formatEuro(t.cost)} (materiali ${formatEuro(t.materials)}, manodopera ${formatEuro(t.labor)})`}
        </span>
      </div>
      {children}
    </section>
  );
}
