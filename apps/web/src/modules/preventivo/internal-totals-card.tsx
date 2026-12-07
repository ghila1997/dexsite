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
        <MarginLine t={t} />
      </div>
      {children}
    </section>
  );
}

/** Elenco breve dei nomi: i primi tre, poi "e altre N". */
function names(list: string[]): string {
  const shown = list.slice(0, 3).join(", ");
  return list.length > 3 ? `${shown} e altre ${list.length - 3}` : shown;
}

/**
 * Margine solo se i costi sono tutti noti: con la manodopera senza costo orario, o con voci che hanno un prezzo
 * ma nessun costo (una lavorazione al mq senza il materiale dentro), sarebbe gonfiato e si dice cosa manca.
 */
function MarginLine({ t }: { t: InternalTotals }) {
  const parts = [
    t.materials > 0 && `materiali ${formatEuro(t.materials)}`,
    t.labor > 0 && `manodopera ${formatEuro(t.labor)}`,
    t.expenses > 0 && `spese ${formatEuro(t.expenses)}`,
  ].filter(Boolean);
  const costLine = `Costi ${formatEuro(t.cost)}${parts.length > 0 ? ` (${parts.join(", ")})` : ""}`;
  if (t.laborWithoutCost || t.missingCost.length > 0) {
    return (
      <>
        <span className="warn-text">Margine da completare</span>
        <span className="muted">
          {t.laborWithoutCost && "Manca il tuo costo orario (Tu › Prezzi). "}
          {t.missingCost.length > 0 &&
            `Senza costo: ${names(t.missingCost)}. Tocca la voce e scrivi quanto ti costa (anche 0). `}
          {costLine}
        </span>
      </>
    );
  }
  return (
    <>
      <span className="accent">
        Margine {t.marginPct !== null ? formatPct(t.marginPct) : ""} · {formatEuro(t.margin)}
      </span>
      <span className="muted">{costLine}</span>
    </>
  );
}
