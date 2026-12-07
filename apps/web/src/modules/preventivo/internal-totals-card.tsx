import type { ReactNode } from "react";
import { formatEuro, formatPct } from "@/modules/prezzi/format";
import type { InternalTotals } from "./build";

type Props = {
  totals: InternalTotals;
  /** In alto a destra: lo stato del preventivo. */
  aside?: ReactNode;
  /** Sotto il margine: cosa controllare, quando e' partito. */
  children?: ReactNode;
};

/** Totale, costi e margine: solo per l'artigiano, mai nel preventivo. Stessi numeri in Home e nel PDF. */
export function InternalTotalsCard({ totals: t, aside, children }: Props) {
  return (
    <section className="tile hero totals" aria-label="Totale e margine, solo per te">
      <div className="hero-top">
        <span className="label">
          {t.discount > 0 ? `Totale IVA esclusa, dopo lo sconto di ${formatEuro(t.discount)}` : "Totale IVA esclusa"} · solo per te
        </span>
        {aside}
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
      {children}
    </section>
  );
}
