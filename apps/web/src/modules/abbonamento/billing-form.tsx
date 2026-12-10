"use client";

import { useState, type FormEvent } from "react";
import { billingErrors, type BillingDetails, type BillingErrors, type BillingField } from "./fiscal";

/**
 * Modulo dei dati di fatturazione: azienda o professionista, oppure privato.
 * I controlli sono gli stessi del server (`fiscal.ts`): l'errore compare sotto il campo quando lo lasci, e all'invio.
 */
export function BillingForm({
  initial,
  next,
  plan,
  prefilled,
  submitLabel,
}: {
  initial: BillingDetails;
  /** Dove andare dopo il salvataggio: il riepilogo prima di pagare, o di nuovo la pagina dei dati. */
  next: "riepilogo" | "dati";
  plan?: string;
  /** I dati vengono da «La tua impresa»: lo si dice in alto. */
  prefilled: boolean;
  submitLabel: string;
}) {
  const [d, setD] = useState<BillingDetails>(initial);
  const [touched, setTouched] = useState<Partial<Record<BillingField, boolean>>>({});
  const [sent, setSent] = useState(false);
  const errors: BillingErrors = billingErrors(d);
  const show = (f: BillingField) => (sent || touched[f] ? errors[f] : undefined);
  const company = d.kind === "company";

  const field = (f: BillingField, label: string, extra: Partial<React.InputHTMLAttributes<HTMLInputElement>> = {}, hint?: string) => {
    const err = show(f);
    const name = f.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
    return (
      <label className={err ? "bill-field has-error" : "bill-field"}>
        <span>{label}</span>
        <input
          name={name}
          value={d[f]}
          onChange={(e) => setD({ ...d, [f]: e.target.value })}
          onBlur={() => setTouched({ ...touched, [f]: true })}
          aria-invalid={!!err}
          {...extra}
        />
        {err ? <small className="field-error">{err}</small> : hint ? <small className="muted">{hint}</small> : null}
      </label>
    );
  };

  const submit = (e: FormEvent) => {
    setSent(true);
    if (Object.keys(errors).length > 0) e.preventDefault();
  };

  return (
    <form action="/api/billing/details" method="post" className="stack bill-form" onSubmit={submit} noValidate>
      <input type="hidden" name="next" value={next} />
      {plan && <input type="hidden" name="piano" value={plan} />}
      <input type="hidden" name="kind" value={d.kind} />
      <div className="seg-choice" role="radiogroup" aria-label="Tipo di intestatario">
        {(["company", "person"] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={d.kind === k} onClick={() => setD({ ...d, kind: k })}>
            {k === "company" ? "Azienda o professionista" : "Privato"}
          </button>
        ))}
      </div>
      {prefilled && company && <p className="bill-from muted">Presi da «La tua impresa»: controlla e completa.</p>}

      {company ? (
        <>
          {field("companyName", "Ragione sociale", { autoComplete: "organization", maxLength: 120 })}
          <div className="fields">
            {field("vatNumber", "Partita IVA", { inputMode: "numeric", maxLength: 16 })}
            {field("taxCode", "Codice fiscale", { autoCapitalize: "characters", maxLength: 16 }, "Se diverso dalla partita IVA")}
          </div>
        </>
      ) : (
        <>
          <div className="fields">
            {field("firstName", "Nome", { autoComplete: "given-name", maxLength: 60 })}
            {field("lastName", "Cognome", { autoComplete: "family-name", maxLength: 60 })}
          </div>
          {field("taxCode", "Codice fiscale", { autoCapitalize: "characters", maxLength: 16 })}
        </>
      )}

      {field("addressLine", "Indirizzo", { autoComplete: "address-line1", maxLength: 120, placeholder: "Via e numero civico" })}
      <div className="fields bill-place">
        {field("postalCode", "CAP", { inputMode: "numeric", autoComplete: "postal-code", maxLength: 5 })}
        {field("city", "Città", { autoComplete: "address-level2", maxLength: 80 })}
        {field("province", "Prov.", { autoCapitalize: "characters", maxLength: 2, placeholder: "CE" })}
      </div>

      {company ? (
        <>
          {field("sdiCode", "Codice destinatario SDI", { autoCapitalize: "characters", maxLength: 7, placeholder: "Es. M5UXCR1" }, "Lo trovi dal tuo commercialista. Facoltativo.")}
          {field("pec", "PEC", { inputMode: "email", autoComplete: "email", maxLength: 120 }, "Facoltativa, se non hai il codice SDI.")}
        </>
      ) : (
        <p className="muted small-note">La fattura arriva anche nella tua area personale dell&apos;Agenzia delle Entrate.</p>
      )}

      {/* I campi dell'altro tipo non partono: il server svuota comunque quelli che non servono. */}
      {company
        ? (["firstName", "lastName"] as const).map((f) => <input key={f} type="hidden" name={f.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)} value="" />)
        : (["companyName", "vatNumber", "sdiCode", "pec"] as const).map((f) => <input key={f} type="hidden" name={f.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)} value="" />)}

      <div className="sub-foot">
        <button type="submit" className="btn wide">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
