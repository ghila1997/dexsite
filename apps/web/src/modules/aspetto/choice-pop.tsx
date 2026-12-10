"use client";

import { useRef, useState, type ReactNode } from "react";
import { Icon } from "./icons";
import { PopShell, usePopPlace } from "./pop-shell";

export type Choice = {
  value: string;
  label: string;
  hint?: string;
  /** Sempre in elenco, anche cercando (es. "Nuova voce", "Nessuna"). */
  keep?: boolean;
};

type Props = {
  /** Titolo del riquadro (anche nome accessibile). */
  title: string;
  options: Choice[];
  current?: string | null;
  onPick: (value: string) => void;
  /** Contenuto e classe del pulsante che apre la scelta. */
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  pressed?: boolean;
  /** Con molte voci compare un campo per cercare. */
  searchAbove?: number;
};

/**
 * Regola dell'app: una scelta aperta da un pulsante si allarga da quel pulsante (.morph-pop).
 * Dialog nativo: Esc e il tasto indietro chiudono, il fuoco resta dentro, funziona anche dentro un pannello.
 */
export function ChoicePop({ title, options, current, onPick, children, className, disabled, pressed, searchAbove = 8 }: Props) {
  const btn = useRef<HTMLButtonElement>(null);
  const { place, open, close } = usePopPlace(btn);

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={className ?? "choice-btn"}
        aria-haspopup="dialog"
        aria-expanded={place !== null}
        aria-pressed={pressed}
        disabled={disabled}
        onClick={open}
      >
        {children}
      </button>
      {place && (
        <PopShell title={title} place={place} onClose={close}>
          <ChoiceList
            options={options}
            current={current}
            search={options.length > searchAbove}
            onPick={(v) => {
              close();
              onPick(v);
            }}
          />
        </PopShell>
      )}
    </>
  );
}

export function ChoiceList({
  options,
  current,
  search,
  onPick,
}: {
  options: Choice[];
  current?: string | null;
  search: boolean;
  onPick: (v: string) => void;
}) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = needle ? options.filter((o) => o.keep || o.label.toLowerCase().includes(needle)) : options;

  return (
    <>
      {search && (
        <input
          type="search"
          className="choice-search"
          placeholder="Cerca…"
          aria-label="Cerca"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      )}
      <ul className="choice-list">
        {shown.map((o) => (
          <li key={o.value}>
            <button type="button" className="choice-opt" aria-current={o.value === current || undefined} onClick={() => onPick(o.value)}>
              <span className="choice-label">
                {o.label}
                {o.hint && <span className="muted choice-hint">{o.hint}</span>}
              </span>
              {o.value === current && <Icon name="check" />}
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="muted choice-empty">Nessun risultato</li>}
      </ul>
    </>
  );
}
