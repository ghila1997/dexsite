"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Sheet } from "@/modules/aspetto/sheet";
import { Icon } from "@/modules/aspetto/icons";
import { CANCEL_REASONS } from "./manage";

/** «Disdici abbonamento»: in un gruppo a parte, apre il pannello che dice cosa succede. */
export function CancelRow({ until }: { until: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ul className="tile group rows">
        <li>
          <button type="button" className="row-open sub-danger-row" onClick={() => setOpen(true)}>
            <span className="row-text">
              <span className="row-title">Disdici abbonamento</span>
            </span>
            <Icon name="next" />
          </button>
        </li>
      </ul>
      {open && <CancelSheet until={until} onClose={() => setOpen(false)} />}
    </>
  );
}

function CancelSheet({ until, onClose }: { until: string; onClose: () => void }) {
  return (
    <Sheet title="Disdire l'abbonamento?" onClose={onClose}>
      <form action="/api/billing/manage" method="post" className="stack sub-cancel-form">
        <input type="hidden" name="action" value="cancel" />
        <h2 className="sheet-title">Disdire l&apos;abbonamento?</h2>
        <p className="muted">Non ti verrà addebitato più nulla. Puoi riattivarlo in qualsiasi momento.</p>
        <dl className="sub-lines">
          <div>
            <dt>Fino al {until}</dt>
            <dd>Tutto attivo</dd>
          </div>
          <div>
            <dt>Dopo</dt>
            <dd>AI e invio PDF in pausa</dd>
          </div>
          <div>
            <dt>I tuoi dati</dt>
            <dd>Restano salvati</dd>
          </div>
        </dl>
        <label className="sub-reason">
          <span>
            Motivo <span className="muted">· facoltativo</span>
          </span>
          <select name="reason" defaultValue="">
            <option value="">Scegli</option>
            {CANCEL_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn wide" onClick={onClose}>
          Resto abbonato
        </button>
        <CancelSubmit until={until} />
      </form>
    </Sheet>
  );
}

function CancelSubmit({ until }: { until: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn wide ghost danger-text" disabled={pending} aria-busy={pending}>
      {pending ? "Disdico…" : `Disdici dal ${until}`}
    </button>
  );
}

/** «Riattiva l'abbonamento»: un tocco, oggi non addebita nulla. */
export function ResumeForm() {
  return (
    <form action="/api/billing/manage" method="post">
      <input type="hidden" name="action" value="resume" />
      <ResumeSubmit />
    </form>
  );
}

function ResumeSubmit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn wide" disabled={pending} aria-busy={pending}>
      {pending ? "Riattivo…" : "Riattiva l'abbonamento"}
    </button>
  );
}
