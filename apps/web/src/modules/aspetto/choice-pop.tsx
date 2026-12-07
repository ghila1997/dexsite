"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./icons";
import { placePop, type Place } from "./pop-place";

export type Choice = { value: string; label: string; hint?: string };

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
  const [place, setPlace] = useState<Place | null>(null);

  function open() {
    const b = btn.current;
    if (!b) return;
    const r = b.getBoundingClientRect();
    setPlace(placePop(r, window.innerWidth, window.innerHeight));
  }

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
        <PopDialog
          title={title}
          place={place}
          options={options}
          current={current}
          search={options.length > searchAbove}
          onClose={() => setPlace(null)}
          onPick={(v) => {
            setPlace(null);
            onPick(v);
          }}
        />
      )}
    </>
  );
}

function PopDialog({
  title,
  place,
  options,
  current,
  search,
  onClose,
  onPick,
}: {
  title: string;
  place: Place;
  options: Choice[];
  current?: string | null;
  search: boolean;
  onClose: () => void;
  onPick: (v: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const needle = q.trim().toLowerCase();
  const shown = needle ? options.filter((o) => o.label.toLowerCase().includes(needle)) : options;

  return (
    <dialog
      ref={ref}
      className="choice-pop"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="choice-card morph-pop"
        tabIndex={-1}
        autoFocus
        style={{ top: place.top, bottom: place.bottom, maxHeight: place.maxHeight, ["--from" as string]: place.from }}
      >
        <div className="choice-head">
          <strong className="choice-title">{title}</strong>
          <button type="button" className="cb pop-x" aria-label="Chiudi" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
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
          {shown.length === 0 && <li className="muted choice-empty">Nessuna voce</li>}
        </ul>
      </div>
    </dialog>
  );
}
