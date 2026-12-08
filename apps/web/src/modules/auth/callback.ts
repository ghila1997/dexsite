/**
 * Il link delle email (conferma dell'indirizzo, nuova password) passa da Supabase e torna su
 * /auth/callback con `?code=` se il link era buono, oppure con un errore se era gia' usato o scaduto.
 * Il codice si scambia con la sessione solo sul dispositivo (e browser) dove e' partita la richiesta:
 * altrove lo scambio fallisce, ma l'indirizzo e' gia' confermato.
 */

export const NEW_PASSWORD_PATH = "/nuova-password";

export type CallbackParams = {
  code?: string | null;
  error?: string | null;
  errorCode?: string | null;
  next?: string | null;
};

/** Solo percorsi interni: mai un indirizzo di un altro sito. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/app";
  return next;
}

const isRecovery = (next: string) => next === NEW_PASSWORD_PATH;

export type CallbackStep = { kind: "exchange"; code: string; next: string } | { kind: "redirect"; to: string };

/** Cosa fare all'arrivo sul callback. */
export function decideCallback(p: CallbackParams): CallbackStep {
  const next = safeNext(p.next);
  if (p.code && !p.error && !p.errorCode) return { kind: "exchange", code: p.code, next };
  return { kind: "redirect", to: isRecovery(next) ? "/password-dimenticata?avviso=link-scaduto" : "/login?avviso=link-scaduto" };
}

/** Dove andare dopo lo scambio del codice. */
export function afterExchange(next: string, ok: boolean): string {
  if (ok) return next;
  return isRecovery(next) ? "/password-dimenticata?avviso=altro-dispositivo" : "/login?avviso=confermata";
}

export type Notice = { tone: "ok" | "warn"; text: string; offerResend?: boolean };

/** Messaggi mostrati sulle pagine d'ingresso dopo un link. */
export function noticeFor(avviso: string | null | undefined): Notice | null {
  switch (avviso) {
    case "confermata":
      return { tone: "ok", text: "Email confermata. Ora accedi con la tua password." };
    case "link-scaduto":
      return {
        tone: "warn",
        text: "Il link è già stato usato o è scaduto. Se avevi già confermato, accedi. Altrimenti chiedi una nuova email.",
        offerResend: true,
      };
    case "altro-dispositivo":
      return {
        tone: "warn",
        text: "Apri il link sullo stesso telefono e browser dove hai chiesto la nuova password, oppure chiedine un'altra qui.",
      };
    default:
      return null;
  }
}

/** Un errore arrivato nel frammento dell'indirizzo (#error=...) dal vecchio formato dei link. */
export function hashHasLinkError(hash: string): boolean {
  const h = new URLSearchParams(hash.replace(/^#/, ""));
  return Boolean(h.get("error") || h.get("error_code"));
}
