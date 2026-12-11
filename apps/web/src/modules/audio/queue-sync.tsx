"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { useEffect } from "react";
import { syncPhotos } from "@/modules/foto/sync";
import { syncNotes } from "./sync";

/**
 * In ogni pagina dell'app: invia i vocali (e le foto) rimasti in coda all'apertura, quando torna la rete e quando si
 * torna sull'app. Serve soprattutto alle registrazioni rapide fatte senza rete (il sopralluogo nasce qui).
 */
export function QueueSync() {
  const refreshData = useRefreshData();
  useEffect(() => {
    const run = () => {
      void syncNotes(() => refreshData()).then((r) => {
        if (r.sent.length > 0) refreshData();
      });
      // Anche le foto scattate senza rete.
      void syncPhotos().then((r) => {
        if (r.sent.length > 0) refreshData();
      });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") run();
    };
    run();
    window.addEventListener("online", run);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", run);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refreshData]);
  return null;
}
