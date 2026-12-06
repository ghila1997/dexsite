import { formatEuro, formatPct } from "@/modules/prezzi/format";
import { LABOR_UNIT_PER } from "@/modules/prezzi/pricing";
import type { InternalTotals } from "./build";
import type { QuoteWarnings } from "./types";

type Props = {
  totals: InternalTotals;
  /** Nella scheda del sopralluogo: cosa manca, in breve (nel preventivo c'e' il riquadro "Da controllare"). */
  warnings?: QuoteWarnings;
  /** Conteggi mostrati in fondo al riquadro (scheda del sopralluogo). */
  stats?: { label: string; value: number; warn?: boolean }[];
};

/** Totale, costi e margine: solo per l'artigiano, mai nel preventivo. Stessi numeri nella scheda e nel preventivo. */
export function InternalTotalsCard({ totals: t, warnings: w, stats }: Props) {
  const notes: string[] = [];
  if (w && w.unpriced.length > 0) notes.push(`${w.unpriced.length} ${w.unpriced.length === 1 ? "voce" : "voci"} senza prezzo`);
  for (const m of w?.missingQuantity ?? []) notes.push(`${m.title}: mancano le ore o giornate, per ora fuori dal totale`);
  for (const m of w?.missingRate ?? []) notes.push(`${m.title}: manca la tariffa a ${LABOR_UNIT_PER[m.kind]}`);

  return (
    <section className="tile hero totals" aria-label="Totale e margine, solo per te">
      <div className="hero-top">
        <span className="label">{t.discount > 0 ? `Totale IVA esclusa, dopo lo sconto di ${formatEuro(t.discount)}` : "Totale IVA esclusa"}</span>
        <span className="badge">Solo per te</span>
      </div>
      <strong className="big num">{formatEuro(t.taxable)}</strong>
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
      {notes.length > 0 && (
        <ul className="hero-warn">
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      {stats && (
        <div className="stats">
          {stats.map((s) => (
            <div key={s.label} className={s.warn ? "stat w" : "stat"}>
              <b className="num">{s.value}</b>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
