"use client";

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
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColor);
  }, [css, themeColor]);
  return null;
}
