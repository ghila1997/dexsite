"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { useEffect } from "react";

/** Ricarica i dati della pagina ogni pochi secondi finche' c'e' qualcosa in elaborazione. */
export function AutoRefresh({ active, everyMs = 4000 }: { active: boolean; everyMs?: number }) {
  const refreshData = useRefreshData();
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => refreshData(), everyMs);
    return () => clearInterval(timer);
  }, [active, everyMs, refreshData]);
  return null;
}
