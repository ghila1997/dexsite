"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./icons";

/**
 * Pannello che sale dal basso (dialog nativo: Esc e il tasto indietro lo chiudono, il fuoco resta dentro).
 * `beforeClose` che risponde false tiene il pannello aperto (es. modifiche non salvate: prima la domanda).
 */
export function Sheet({
  title,
  onClose,
  beforeClose,
  children,
}: {
  title: string;
  onClose: () => void;
  beforeClose?: () => boolean;
  children: ReactNode;
}) {
  const tryClose = () => {
    if (!beforeClose || beforeClose()) onClose();
  };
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
      onCancel={(e) => {
        // Esc o tasto indietro: il dialog si chiuderebbe da solo, prima si chiede.
        if (beforeClose && !beforeClose()) e.preventDefault();
      }}
      onClick={(e) => {
        // Tocco fuori dal pannello: chiude.
        if (e.target === e.currentTarget) tryClose();
      }}
    >
      {/* Il fuoco va sul pannello, non sul primo campo: su iPhone la tastiera non deve aprirsi da sola. */}
      <div className="sheet-body" tabIndex={-1} autoFocus>
        <div className="sheet-top">
          <span className="grab" aria-hidden="true" />
          <button type="button" className="cb pop-x" aria-label="Chiudi" onClick={tryClose}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
