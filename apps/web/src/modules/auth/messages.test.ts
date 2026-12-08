import { describe, expect, it } from "vitest";
import { authErrorMessage } from "./messages";

describe("authErrorMessage", () => {
  it("credenziali errate", () => {
    expect(authErrorMessage({ code: "invalid_credentials", status: 400 })).toMatch(/email o password/i);
    expect(authErrorMessage({ message: "Invalid login credentials" })).toMatch(/email o password/i);
  });
  it("account gia' esistente", () => {
    expect(authErrorMessage({ code: "user_already_exists", status: 422 })).toMatch(/esiste già/i);
    expect(authErrorMessage({ message: "User already registered" })).toMatch(/esiste già/i);
  });
  it("password debole", () => {
    expect(authErrorMessage({ code: "weak_password" })).toMatch(/password/i);
  });
  it("email non confermata", () => {
    expect(authErrorMessage({ code: "email_not_confirmed" })).toMatch(/conferma/i);
    expect(authErrorMessage({ code: "same_password" })).toMatch(/diversa/);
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
