"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { rememberPage, reportError } from "./trail-store";

let fetchPatched = false;

/**
 * Nel layout dell'app, una volta sola: ricorda le schermate aperte e registra da solo gli errori che l'app vede
 * (errori di script, promesse rifiutate, risposte 5xx del nostro server). Le pagine rotte le registra `error.tsx`.
 */
export function ErrorCatcher() {
  const path = usePathname();

  useEffect(() => {
    rememberPage(path);
  }, [path]);

  useEffect(() => {
    const onError = (e: ErrorEvent) => {
      // Errori di script di altri siti (estensioni, "Script error.") non dicono niente: si ignorano.
      if (!e.message || e.message === "Script error.") return;
      reportError("script", e.message);
    };
    const onRejection = (e: PromiseRejectionEvent) => {
      const r = e.reason as unknown;
      const message = r instanceof Error ? r.message : typeof r === "string" ? r : "";
      // Navigazioni interrotte e richieste annullate sono normali.
      if (!message || /abort|NEXT_REDIRECT|NEXT_NOT_FOUND/i.test(message)) return;
      reportError("promise", message);
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);

    if (!fetchPatched) {
      fetchPatched = true;
      const original = window.fetch.bind(window);
      window.fetch = async (input, init) => {
        const res = await original(input, init);
        try {
          const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.href);
          if (res.status >= 500 && url.origin === location.origin && url.pathname.startsWith("/api/")) {
            reportError("request", `${init?.method ?? "GET"} ${url.pathname} → ${res.status}`);
          }
        } catch {
          // niente
        }
        return res;
      };
    }

    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return null;
}
