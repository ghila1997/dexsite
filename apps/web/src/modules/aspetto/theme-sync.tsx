"use client";

import { useEffect } from "react";
import { THEME_STORAGE_KEY } from "./boot";
import { method, plugin } from "@/lib/native";
import { systemBarsStyle, type ThemeBg } from "./theme";
import { setCurrentBg } from "./theme-toggle";

/**
 * Tiene in memoria sul telefono l'ultimo aspetto, cosi' alla prossima apertura lo script di avvio
 * lo applica prima che la pagina si veda (niente lampo di colori sbagliati). Il valore vero resta nel profilo.
 */
export function ThemeSync({ bg, css, themeColor }: { bg: ThemeBg; css: string; themeColor: string }) {
  useEffect(() => {
    setCurrentBg(bg);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ css, color: themeColor, bg }));
    } catch {
      // Memoria del browser non disponibile: si vede solo un attimo l'aspetto predefinito.
    }
    // Da qui in poi comanda lo stile arrivato dal server.
    document.documentElement.removeAttribute("style");
  }, [bg, css, themeColor]);

  // Colore della barra del telefono. L'intestazione della pagina porta quello predefinito (leggere il
  // profilo li' bloccherebbe il prerender) e Next la riscrive dopo ogni cambio di schermata, anche
  // qualche decimo di secondo dopo: si rimette il colore scelto ogni volta che cambia.
  useEffect(() => {
    setBarColor(themeColor);
    const observer = new MutationObserver(applyBarColor);
    observer.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ["content"] });
    return () => observer.disconnect();
  }, [themeColor]);
  return null;
}

/** Il colore voluto per la barra: quello del tema in uso. */
let barColor: string | null = null;

/** Colore della barra del browser e del telefono (quella in alto e, su Android, quella dei tasti). */
export function setBarColor(color: string) {
  barColor = color;
  applyBarColor();
  // Nell'app degli store le barre sono del colore del fondo (fasce in globals.css): orologio e tasti scuri sul tema
  // chiaro, chiari su Grafite.
  void method<[{ style: string }], void>(plugin("SystemBars"), "setStyle")?.({ style: systemBarsStyle(color) }).catch(() => {});
}

function applyBarColor() {
  if (!barColor) return;
  const color = barColor;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    // Solo se diverso: cambiarlo sempre farebbe ripartire l'osservatore all'infinito.
    if (m.getAttribute("content") !== color) m.setAttribute("content", color);
  });
}
