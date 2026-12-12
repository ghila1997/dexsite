"use client";

import { useEffect } from "react";

/**
 * Attiva l'apertura senza rete (service worker `/sw.js`, vedi offline.ts) quando si entra nell'app.
 * Solo nella versione pubblicata: in sviluppo i file cambiano di continuo e una copia vecchia confonderebbe.
 */
export function OfflineRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Senza service worker l'app funziona come prima: solo, non si apre senza rete.
    });
  }, []);
  return null;
}
