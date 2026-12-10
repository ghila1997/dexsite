"use client";

import { createClient } from "@/lib/supabase/browser";
import { addError, addPage, parseTrail, type ErrorSource, type Trail } from "./trail";
import { platform } from "./native";

/** Il percorso vive nella sessione del browser: si azzera chiudendo l'app, non lascia tracce sul telefono. */
const KEY = "dexsite:trail";
/** Errori gia' mandati al database in questa sessione: lo stesso errore una volta sola, al massimo 10. */
const SENT_KEY = "dexsite:errors-sent";
const MAX_SENT = 10;

export function readTrail(): Trail {
  try {
    return parseTrail(sessionStorage.getItem(KEY));
  } catch {
    return parseTrail(null);
  }
}

function writeTrail(t: Trail) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(t));
  } catch {
    // navigazione privata senza spazio: il percorso non c'e', la segnalazione parte lo stesso
  }
}

export function rememberPage(path: string) {
  writeTrail(addPage(readTrail(), path, new Date()));
}

function firstTime(signature: string): boolean {
  try {
    const sent = JSON.parse(sessionStorage.getItem(SENT_KEY) ?? "[]") as string[];
    if (sent.includes(signature) || sent.length >= MAX_SENT) return false;
    sessionStorage.setItem(SENT_KEY, JSON.stringify([...sent, signature]));
    return true;
  } catch {
    return false;
  }
}

/** Telefono e schermo, senza dati personali. */
export function deviceInfo() {
  return {
    platform: platform(),
    ua: navigator.userAgent.slice(0, 300),
    screen: `${window.screen.width}x${window.screen.height}`,
    standalone: window.matchMedia?.("(display-mode: standalone)").matches ?? false,
  };
}

/**
 * Errore visto dall'app: va nel percorso (per la prossima segnalazione) e, la prima volta in questa sessione,
 * nella tabella degli errori. Non lancia mai: chi segnala un errore non deve crearne un altro.
 */
export function reportError(source: ErrorSource, message: string, digest?: string) {
  try {
    writeTrail(addError(readTrail(), source, message, new Date()));
    if (!firstTime(`${source}:${digest ?? message}`.slice(0, 200))) return;
    const page = location.pathname.slice(0, 300);
    void createClient()
      .from("app_errors")
      .insert({
        source,
        message: message.trim().slice(0, 500) || "Errore senza messaggio",
        digest: digest?.slice(0, 100) ?? null,
        page,
        context: { pages: readTrail().pages, device: deviceInfo() },
      })
      .then(
        () => {},
        () => {},
      );
  } catch {
    // niente
  }
}
