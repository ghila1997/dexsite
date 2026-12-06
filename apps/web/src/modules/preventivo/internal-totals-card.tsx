import { formatEuro, formatPct } from "@/modules/prezzi/format";
import { LABOR_UNIT_PER } from "@/modules/prezzi/pricing";
import type { InternalTotals } from "./build";
import type { QuoteWarnings } from "./types";

type Props = {
  totals: InternalTotals;
  /** Nella scheda del sopralluogo: cosa manca, in breve (nel preventivo c'e' il riquadro "Da controllare"). */
  warnings?: QuoteWarnings;
};

/** Totale, costi e margine: solo per l'artigiano, mai nel preventivo. Stessi numeri nella scheda e nel preventivo. */
export function InternalTotalsCard({ totals: t, warnings: w }: Props) {
  return (
    <div className="totals card">
      <div className="row">
        <span>{t.discount > 0 ? `Totale IVA esclusa, dopo lo sconto di ${formatEuro(t.discount)}` : "Totale IVA esclusa"}</span>
        <strong className="push">{formatEuro(t.taxable)}</strong>
      </div>
      <div className="row muted">
        <span>{t.laborWithoutCost ? "Costi dei materiali" : `Costi (materiali ${formatEuro(t.materials)}, manodopera ${formatEuro(t.labor)})`}</span>
        <span className="push">{formatEuro(t.cost)}</span>
      </div>
      {!t.laborWithoutCost && (
        <div className="row">
          <span>Margine</span>
          <strong className="push">
            {formatEuro(t.margin)}
            {t.marginPct !== null ? ` · ${formatPct(t.marginPct)}` : ""}
          </strong>
        </div>
      )}
      {w && w.unpriced.length > 0 && (
        <span className="muted">
          {w.unpriced.length} {w.unpriced.length === 1 ? "voce" : "voci"} senza prezzo
        </span>
      )}
      {w?.missingQuantity.map((m) => (
        <span key={m.id} className="muted">
          {m.title}: mancano le ore o giornate, per ora fuori dal totale
        </span>
      ))}
      {w?.missingRate.map((m) => (
        <span key={m.id} className="muted">
          {m.title}: manca la tariffa a {LABOR_UNIT_PER[m.kind]}
        </span>
      ))}
      <span className="muted">Visibile solo a te, non compare nel preventivo.</span>
    </div>
  );
}
