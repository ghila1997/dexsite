import { describe, expect, it } from "vitest";
import { authErrorMessage } from "./messages";

describe("authErrorMessage", () => {
  it("codice errato o scaduto", () => {
    expect(authErrorMessage({ code: "otp_expired", status: 403 })).toMatch(/codice.*(scaduto|non valido)/i);
    expect(authErrorMessage({ message: "Token has expired or is invalid" })).toMatch(/codice/i);
  });
  it("troppe richieste", () => {
    expect(authErrorMessage({ code: "over_email_send_rate_limit", status: 429 })).toMatch(/troppi tentativi|attendi/i);
    expect(authErrorMessage({ status: 429 })).toMatch(/troppi tentativi|attendi/i);
  });
  it("errore sconosciuto: messaggio generico, mai il testo tecnico", () => {
    const msg = authErrorMessage({ message: "boom internal stack" });
    expect(msg).not.toMatch(/boom/);
    expect(msg.length).toBeGreaterThan(10);
  });
});
