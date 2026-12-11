"use client";

import type { AnchorHTMLAttributes, MouseEvent } from "react";
import { nativeFiles } from "@/lib/native-files";

/**
 * Link che apre un PDF in una nuova scheda. A ogni tocco l'indirizzo cambia (`v=` con l'ora), cosi' il telefono non
 * riapre una copia vecchia gia' caricata: su iPhone, dall'app sulla schermata Home, il PDF restava quello di prima
 * anche dopo le modifiche, nonostante il server risponda senza cache.
 * Nell'app degli store il PDF si scarica (con l'accesso dell'artigiano) e si apre con l'app del telefono: il browser
 * dentro l'app Android non mostra i PDF.
 */
export function PdfLink({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const fresh = (e: MouseEvent<HTMLAnchorElement>) => {
    const url = new URL(href, window.location.origin);
    url.searchParams.set("v", String(Date.now()));
    e.currentTarget.href = url.pathname + url.search;
    onClick?.(e);
    const files = nativeFiles();
    if (!files || e.defaultPrevented) return;
    e.preventDefault();
    void openInApp(url.pathname + url.search, files.open);
  };
  return <a href={href} target="_blank" rel="noopener" {...rest} onClick={fresh} />;
}

async function openInApp(path: string, open: (f: File) => Promise<void>) {
  try {
    const res = await fetch(path, { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const name = decodeURIComponent(res.headers.get("X-File-Name") ?? "") || "Preventivo.pdf";
    await open(new File([await res.blob()], name, { type: "application/pdf" }));
  } catch {
    window.alert("Impossibile aprire il PDF. Riprova.");
  }
}
