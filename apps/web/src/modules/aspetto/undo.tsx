"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Pending = {
  key: number;
  text: string;
  undo: () => void;
  /** Cosa fare se nessuno annulla (es. eliminare davvero). Parte alla scadenza, con un nuovo avviso o lasciando la pagina. */
  commit?: () => void;
};

/** Quanto resta in vista "… · Annulla" (ms). */
export const UNDO_MS = 5000;

/**
 * Avviso in basso "Riga eliminata · Annulla" dopo un gesto: al posto di "Sei sicuro?", si torna indietro.
 * `show` apre l'avviso; `toast` va messo nella pagina.
 */
export function useUndo() {
  const [current, setCurrent] = useState<Pending | null>(null);
  const ref = useRef<Pending | null>(null);
  const timer = useRef<number | null>(null);
  const seq = useRef(0);

  const settle = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    const p = ref.current;
    ref.current = null;
    return p;
  }, []);

  const show = useCallback(
    (text: string, undo: () => void, commit?: () => void) => {
      settle()?.commit?.();
      const p: Pending = { key: ++seq.current, text, undo, commit };
      ref.current = p;
      setCurrent(p);
      timer.current = window.setTimeout(() => {
        if (ref.current !== p) return;
        settle();
        setCurrent(null);
        p.commit?.();
      }, UNDO_MS);
    },
    [settle],
  );

  const undo = useCallback(() => {
    const p = settle();
    setCurrent(null);
    p?.undo();
  }, [settle]);

  // Lasciando la pagina (o chiudendo l'app) quello che era in sospeso si fa davvero.
  useEffect(() => {
    const flush = () => settle()?.commit?.();
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [settle]);

  const toast = current ? (
    <div key={current.key} className="undo-toast" role="status">
      <span>{current.text}</span>
      <button type="button" onClick={undo}>
        Annulla
      </button>
    </div>
  ) : null;

  return { show, toast };
}
