"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Icon } from "./icons";
import { placePop, type Place } from "./pop-place";

/** Calcola dove aprire il riquadro rispetto al pulsante che lo apre. */
export function usePopPlace(btn: RefObject<HTMLElement | null>) {
  const [place, setPlace] = useState<Place | null>(null);
  function open() {
    const b = btn.current;
    if (b) setPlace(placePop(b.getBoundingClientRect(), window.innerWidth, window.innerHeight));
  }
  return { place, open, close: () => setPlace(null) };
}

/**
 * Riquadro che si allarga dal pulsante (.morph-pop), con titolo e X per chiudere.
 * Dialog nativo: Esc e il tasto indietro chiudono, il fuoco resta dentro, funziona anche dentro un pannello.
 */
export function PopShell({ title, place, onClose, children }: { title: string; place: Place; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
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
        {children}
      </div>
    </dialog>
  );
}
