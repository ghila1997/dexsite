"use client";

import { useState } from "react";
import type { Interval } from "@/lib/stripe";
import { usePortalBusy } from "./portal-row";

type Props = {
  /** Data del primo addebito se si e' ancora in prova (i giorni non si perdono); null se si paga subito. */
  firstCharge: string | null;
  /** Dati di fatturazione gia' salvati: si salta al riepilogo (dove si possono cambiare). */
  hasDetails: boolean;
  month: { price: string } | null;
  year: { price: string; perMonth: string; saving: number } | null;
};

/** I due piani affiancati, l'annuale gia' scelto; il riepilogo e il pulsante seguono la scelta. Il prezzo vero lo decide il server. */
export function PlanPicker({ firstCharge, hasDetails, month, year }: Props) {
  const [plan, setPlan] = useState<Interval>("year");
  const price = plan === "year" ? year?.price : month?.price;

  return (
    <form action={hasDetails ? "/app/tu/abbonamento/piano/riepilogo" : "/app/tu/abbonamento/piano/dati"} method="get" className="plan-form">
      <input type="hidden" name="piano" value={plan} />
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
          {firstCharge ? (
            <div>
              <dt>Primo addebito</dt>
              <dd>
                {price} il {firstCharge}, alla fine della prova
              </dd>
            </div>
          ) : (
            <div>
              <dt>Paghi oggi</dt>
              <dd>{price}</dd>
            </div>
          )}
          <div>
            <dt>Poi</dt>
            <dd>{plan === "year" ? "Si rinnova ogni anno" : "Si rinnova ogni mese"}</dd>
          </div>
        </dl>
      )}

      <div className="sub-foot">
        <button type="submit" className="btn wide">
          {plan === "year" ? "Continua con l’annuale" : "Continua con il mensile"}
        </button>
        <span className="muted small-note">Disdici quando vuoi · pagamento con Stripe</span>
      </div>
    </form>
  );
}

const PLAN_NAME: Record<Interval, string> = { month: "Mensile", year: "Annuale" };
const EVERY: Record<Interval, string> = { month: "al mese", year: "all'anno" };

/**
 * Cambia piano, per chi e' gia' abbonato: le stesse schede della prima scelta, con «Attivo» su quella di adesso.
 * Il cambio parte alla data del prossimo addebito (`when`): oggi non si paga nulla, il periodo in corso si finisce.
 * Con un cambio gia' prenotato le schede sono ferme e resta solo «Annulla il cambio».
 */
export function PlanChange({
  current,
  when,
  trial,
  pending,
  month,
  year,
  yearSaving,
}: {
  current: Interval;
  /** Data del prossimo addebito, gia' scritta ("22 dicembre"). */
  when: string;
  /** Ancora in prova gratuita. */
  trial: boolean;
  /** Cambio gia' prenotato verso l'altro piano. */
  pending: boolean;
  month: { price: string } | null;
  year: { price: string; perMonth: string; saving: number } | null;
  /** Quanto si risparmia all'anno con l'annuale ("70 €"); null se niente. */
  yearSaving: string | null;
}) {
  const other: Interval = current === "year" ? "month" : "year";
  const [plan, setPlan] = useState<Interval>(pending ? current : other);
  const [busy, start] = usePortalBusy();
  const priceOf = (i: Interval) => (i === "year" ? year?.price : month?.price) ?? "—";
  const shortWhen = when.replace(/^(\d+) (\p{L}{3})\p{L}*/u, "$1 $2");
  // Sempre il piano per nome: "prova gratuita" da sola sembrava un piano diverso dal mensile segnato «Attivo».
  const untilNow = `${PLAN_NAME[current]}, ${trial ? "ancora nei giorni gratis" : "già pagato"}`;

  const card = (i: Interval) => (
    <button
      type="button"
      role="radio"
      aria-checked={plan === i}
      className="plan-card"
      disabled={pending || busy}
      onClick={() => setPlan(i)}
    >
      {i === current && <span className="plan-badge cur">Attivo</span>}
      {i !== current && pending && <span className="plan-badge next">Dal {shortWhen}</span>}
      {i === "year" && year && year.saving > 0 && <span className="plan-badge">−{year.saving}%</span>}
      <span className="plan-name">{PLAN_NAME[i]}</span>
      <b className="plan-price num">{priceOf(i)}</b>
      <span className="muted">{EVERY[i]}</span>
      {i === "year" && year ? <span className="plan-note acc">{year.perMonth} al mese</span> : <span className="plan-note muted">Nessun vincolo</span>}
    </button>
  );

  const rows: [string, string, boolean?][] = pending
    ? [
        ["Cambio prenotato", `${PLAN_NAME[other]} dal ${when}`, true],
        [`Fino al ${when}`, untilNow],
        [`Dal ${when}`, `${PLAN_NAME[other]}, ${priceOf(other)} ${EVERY[other]}`],
      ]
    : plan === current
      ? [
          ["Il tuo piano", `${PLAN_NAME[current]}, ${priceOf(current)} ${EVERY[current]}`],
          [trial ? "Giorni gratis fino al" : "Prossimo addebito", when],
        ]
      : [
          ["Oggi paghi", "0 €"],
          [`Fino al ${when}`, untilNow],
          [`Dal ${when}`, `${PLAN_NAME[other]}, ${priceOf(other)} ${EVERY[other]}`, true],
          ...(other === "year" && yearSaving ? ([["Risparmi", `${yearSaving} all'anno`]] as [string, string][]) : []),
        ];

  const target = other === "year" ? "all'annuale" : "al mensile";
  return (
    <form action="/api/billing/switch" method="post" className="plan-form" onSubmit={start}>
      <input type="hidden" name="action" value={pending ? "undo" : "schedule"} />
      <div className="plan-cards" role="radiogroup" aria-label="Piano">
        {card("month")}
        {card("year")}
      </div>

      <dl className="tile plan-sum">
        {rows.map(([k, v, acc]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd className={acc ? "acc" : undefined}>{v}</dd>
          </div>
        ))}
      </dl>

      <div className="sub-foot">
        {pending ? (
          <button type="submit" className="btn wide ghost danger-text" disabled={busy} aria-busy={busy}>
            {busy ? "Un momento…" : `Annulla il cambio, resto sul ${PLAN_NAME[current].toLowerCase()}`}
          </button>
        ) : plan === current ? (
          <button type="button" className="btn wide" disabled>
            È il tuo piano attuale
          </button>
        ) : (
          <button type="submit" className="btn wide" disabled={busy} aria-busy={busy}>
            {busy ? "Un momento…" : `Passa ${target} dal ${when}`}
          </button>
        )}
        <span className="muted small-note">
          {pending
            ? trial
              ? `Nessun addebito prima del ${when}`
              : `Fino al ${when} resti sul ${PLAN_NAME[current].toLowerCase()}`
            : plan === current
              ? `Scegli ${PLAN_NAME[other].toLowerCase()} per cambiare`
              : other === "month"
                ? "L'anno pagato lo usi tutto · nessun rimborso a metà"
                : `Fino al ${when} puoi annullare da qui`}
        </span>
      </div>
    </form>
  );
}
