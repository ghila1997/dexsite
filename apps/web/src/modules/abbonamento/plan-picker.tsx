"use client";

import { useState } from "react";
import type { Interval } from "@/lib/stripe";

type Props = {
  /** Data del primo addebito se si e' ancora in prova (i giorni non si perdono); null se si paga subito. */
  firstCharge: string | null;
  month: { price: string } | null;
  year: { price: string; perMonth: string; saving: number } | null;
};

/** I due piani affiancati, l'annuale gia' scelto; il riepilogo e il pulsante seguono la scelta. Il prezzo vero lo decide il server. */
export function PlanPicker({ firstCharge, month, year }: Props) {
  const [plan, setPlan] = useState<Interval>("year");
  const price = plan === "year" ? year?.price : month?.price;

  return (
    <form action="/api/billing/checkout" method="post" className="plan-form">
      <input type="hidden" name="interval" value={plan} />
      <div className="plan-cards" role="radiogroup" aria-label="Piano">
        <button type="button" role="radio" aria-checked={plan === "month"} className="plan-card" onClick={() => setPlan("month")}>
          <span className="plan-name">Mensile</span>
          <b className="plan-price num">{month?.price ?? "—"}</b>
          <span className="muted">al mese</span>
          <span className="plan-note muted">Nessun vincolo</span>
        </button>
        <button type="button" role="radio" aria-checked={plan === "year"} className="plan-card" onClick={() => setPlan("year")}>
          {year && year.saving > 0 && <span className="plan-badge">−{year.saving}%</span>}
          <span className="plan-name">Annuale</span>
          <b className="plan-price num">{year?.price ?? "—"}</b>
          <span className="muted">all&apos;anno</span>
          {year && <span className="plan-note acc">{year.perMonth} al mese</span>}
        </button>
      </div>

      {price && (
        <dl className="tile plan-sum">
          <div>
            <dt>Oggi paghi</dt>
            <dd>{firstCharge ? "0 €" : price}</dd>
          </div>
          <div>
            <dt>{firstCharge ? "Primo addebito" : "Poi"}</dt>
            <dd>{firstCharge ? `${price} il ${firstCharge}` : plan === "year" ? "si rinnova ogni anno" : "si rinnova ogni mese"}</dd>
          </div>
        </dl>
      )}

      <div className="sub-foot">
        <button type="submit" className="btn wide">
          {plan === "year" ? "Continua con l’annuale" : "Continua con il mensile"}
        </button>
        <span className="muted small-note">IVA inclusa · disdici quando vuoi · pagamento con Stripe</span>
      </div>
    </form>
  );
}
