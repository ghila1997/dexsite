"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Icon } from "./icons";
import { canGoBack, NAV_KEY, nextStack, parseStack } from "./back-nav";

function readStack(): string[] {
  try {
    return parseStack(sessionStorage.getItem(NAV_KEY));
  } catch {
    return [];
  }
}

/** Tiene il conto delle pagine viste (nel layout dell'app, una volta sola). */
export function NavTracker() {
  const path = usePathname();
  useEffect(() => {
    try {
      sessionStorage.setItem(NAV_KEY, JSON.stringify(nextStack(readStack(), path)));
    } catch {
      // Navigazione privata senza spazio: "Indietro" porta alla pagina sopra.
    }
  }, [path]);
  return null;
}

/**
 * Indietro come il tasto del telefono: torna alla pagina da cui sei arrivato (Home, Attività, cliente…).
 * Se la pagina si è aperta da sola (link, icona, ricarica senza storia), va alla pagina sopra: `fallback`.
 */
export function BackButton({ fallback }: { fallback: string }) {
  const router = useRouter();
  return (
    <a
      href={fallback}
      className="cb"
      aria-label="Indietro"
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        if (canGoBack(readStack())) return router.back();
        // Nessuna pagina prima: la pagina sopra prende il posto di questa e diventa l'inizio.
        try {
          sessionStorage.removeItem(NAV_KEY);
        } catch {}
        router.replace(fallback);
      }}
    >
      <Icon name="back" />
    </a>
  );
}
