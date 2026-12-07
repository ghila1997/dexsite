"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./icons";

/** Pannello che sale dal basso (dialog nativo: Esc e il tasto indietro lo chiudono, il fuoco resta dentro). */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    // Niente close() all'uscita: il suo evento "close" arriverebbe dopo e richiuderebbe un pannello appena riaperto.
    // Togliere il dialog dalla pagina basta a chiuderlo.
  }, []);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        // Tocco fuori dal pannello: chiude.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Il fuoco va sul pannello, non sul primo campo: su iPhone la tastiera non deve aprirsi da sola. */}
      <div className="sheet-body" tabIndex={-1} autoFocus>
        <div className="sheet-top">
          <span className="grab" aria-hidden="true" />
          <button type="button" className="cb pop-x" aria-label="Chiudi" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
