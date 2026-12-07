"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, type IconName } from "./icons";
import { PopShell, usePopPlace } from "./pop-shell";

/** Conferma prima di un'azione che non si annulla: dice cosa succede, poi chiede. */
export type Confirm = {
  question: string;
  /** Cosa sparisce o cambia. Se servono dati dal database, usa load. */
  lines?: string[];
  load?: () => Promise<string[]>;
  button: string;
  /** Rosso per le eliminazioni (predefinito), colore dell'app per il resto. */
  danger?: boolean;
  footnote?: string;
  run: () => Promise<void>;
};

export type Action = {
  key: string;
  label: string;
  hint?: string;
  icon: IconName;
  danger?: boolean;
  /** Azione diretta (es. apre un altro pannello). */
  run?: () => void;
  /** Azione che chiede conferma nello stesso riquadro. */
  confirm?: Confirm;
};

/**
 * Pulsante «⋯»: il menu si allarga dal pulsante; le eliminazioni stanno in fondo, in rosso,
 * e chiedono conferma nello stesso riquadro.
 */
export function ActionMenu({ title, actions, className = "cb" }: { title: string; actions: Action[]; className?: string }) {
  const btn = useRef<HTMLButtonElement>(null);
  const { place, open, close } = usePopPlace(btn);
  const [asking, setAsking] = useState<Action | null>(null);
  const safe = actions.filter((a) => !a.danger);
  const danger = actions.filter((a) => a.danger);

  function shut() {
    setAsking(null);
    close();
  }

  function row(a: Action) {
    return (
      <li key={a.key}>
        <button
          type="button"
          className={`choice-opt action-opt${a.danger ? " danger" : ""}`}
          onClick={() => {
            if (a.confirm) return setAsking(a);
            shut();
            a.run?.();
          }}
        >
          <span className="action-ico">
            <Icon name={a.icon} size={18} />
          </span>
          <span className="choice-label">
            {a.label}
            {a.hint && <span className="muted choice-hint">{a.hint}</span>}
          </span>
        </button>
      </li>
    );
  }

  return (
    <>
      <button ref={btn} type="button" className={className} aria-label={title} aria-haspopup="dialog" aria-expanded={place !== null} onClick={open}>
        <Icon name="dots" />
      </button>
      {place && (
        <PopShell title={asking ? asking.label : title} place={place} onClose={shut}>
          {asking?.confirm ? (
            <ConfirmView confirm={asking.confirm} onCancel={() => setAsking(null)} onDone={shut} />
          ) : (
            <ul className="choice-list">
              {safe.map(row)}
              {safe.length > 0 && danger.length > 0 && <li className="action-sep" aria-hidden="true" />}
              {danger.map(row)}
            </ul>
          )}
        </PopShell>
      )}
    </>
  );
}

/** Pulsante che chiede conferma in un riquadro che si allarga da lui. */
export function ConfirmButton({
  title,
  confirm,
  className,
  children,
  disabled,
}: {
  title: string;
  confirm: Confirm;
  className?: string;
  children: ReactNode;
  disabled?: boolean;
}) {
  const btn = useRef<HTMLButtonElement>(null);
  const { place, open, close } = usePopPlace(btn);
  return (
    <>
      <button ref={btn} type="button" className={className} aria-haspopup="dialog" disabled={disabled} onClick={open}>
        {children}
      </button>
      {place && (
        <PopShell title={title} place={place} onClose={close}>
          <ConfirmView confirm={confirm} onCancel={close} onDone={close} />
        </PopShell>
      )}
    </>
  );
}

function ConfirmView({ confirm, onCancel, onDone }: { confirm: Confirm; onCancel: () => void; onDone: () => void }) {
  const [lines, setLines] = useState<string[] | null>(confirm.load ? null : (confirm.lines ?? []));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const danger = confirm.danger ?? true;

  useEffect(() => {
    if (!confirm.load) return;
    let live = true;
    confirm
      .load()
      .then((l) => live && setLines(l))
      .catch(() => live && setError("Non riesco a leggere cosa c'è dentro. Controlla la connessione."));
    return () => {
      live = false;
    };
  }, [confirm]);

  async function go() {
    setError(null);
    setBusy(true);
    try {
      await confirm.run();
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Qualcosa non è andato. Riprova.");
      setBusy(false);
    }
  }

  return (
    <div className="confirm">
      <p className="confirm-q">{confirm.question}</p>
      {lines === null && !error ? (
        <p className="muted">Controllo cosa c&apos;è dentro…</p>
      ) : (
        lines &&
        lines.length > 0 && (
          <ul className={`confirm-lines${danger ? " danger" : ""}`}>
            {lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        )
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="confirm-acts">
        <button type="button" className="btn ghost" onClick={onCancel} disabled={busy}>
          Annulla
        </button>
        <button
          type="button"
          className={danger ? "btn danger" : "btn"}
          onClick={() => void go()}
          disabled={busy || (lines === null && !!confirm.load && !error)}
        >
          {busy ? "Un attimo…" : confirm.button}
        </button>
      </div>
      {confirm.footnote && <p className="muted confirm-foot">{confirm.footnote}</p>}
    </div>
  );
}
