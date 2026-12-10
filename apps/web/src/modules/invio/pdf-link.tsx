"use client";

import type { AnchorHTMLAttributes, MouseEvent } from "react";

/**
 * Link che apre un PDF in una nuova scheda. A ogni tocco l'indirizzo cambia (`v=` con l'ora), cosi' il telefono non
 * riapre una copia vecchia gia' caricata: su iPhone, dall'app sulla schermata Home, il PDF restava quello di prima
 * anche dopo le modifiche, nonostante il server risponda senza cache.
 */
export function PdfLink({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const fresh = (e: MouseEvent<HTMLAnchorElement>) => {
    const url = new URL(href, window.location.origin);
    url.searchParams.set("v", String(Date.now()));
    e.currentTarget.href = url.pathname + url.search;
    onClick?.(e);
  };
  return <a href={href} target="_blank" rel="noopener" {...rest} onClick={fresh} />;
}
