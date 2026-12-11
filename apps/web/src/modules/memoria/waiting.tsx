"use client";

import { useEffect, useState } from "react";
import { BrandMark } from "@/modules/aspetto/brand";

/**
 * Al posto della sagoma, quando non c'e' ancora niente in memoria (primissima apertura su questo telefono):
 * niente per un attimo, poi il marchio tenue al centro. Di solito i dati arrivano prima che compaia.
 */
export function Waiting({ error }: { error?: boolean }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 400);
    return () => clearTimeout(t);
  }, []);
  if (error) return <p className="error">Impossibile caricare i dati. Controlla la connessione e riprova.</p>;
  return (
    <div className="waiting" role="status" aria-label="Caricamento">
      {show && <BrandMark size={44} className="waiting-mark" decorative />}
    </div>
  );
}
