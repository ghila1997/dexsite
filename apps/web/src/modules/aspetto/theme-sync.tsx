"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { THEME_STORAGE_KEY } from "./boot";

/**
 * Tiene in memoria sul telefono l'ultimo aspetto, cosi' alla prossima apertura lo script di avvio
 * lo applica prima che la pagina si veda (niente lampo di colori sbagliati). Il valore vero resta nel profilo.
 */
export function ThemeSync({ css, themeColor }: { css: string; themeColor: string }) {
  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ css, color: themeColor }));
    } catch {
      // Memoria del browser non disponibile: si vede solo un attimo l'aspetto predefinito.
    }
    // Da qui in poi comanda lo stile arrivato dal server.
    document.documentElement.removeAttribute("style");
  }, [css, themeColor]);

  // Colore della barra del telefono: rimesso a ogni cambio di schermata, perche' l'intestazione
  // della pagina porta quello predefinito (leggere il profilo li' bloccherebbe il prerender).
  const pathname = usePathname();
  useEffect(() => {
    setBarColor(themeColor);
  }, [themeColor, pathname]);
  return null;
}

/** Colore della barra del browser e del telefono (quella in alto e, su Android, quella dei tasti). */
export function setBarColor(color: string) {
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", color));
}
