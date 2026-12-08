import { describe, expect, it } from "vitest";
import { decideRedirect } from "./access";

describe("decideRedirect", () => {
  it("non loggato su /app va a /login", () => {
    expect(decideRedirect("/app", false)).toBe("/login");
    expect(decideRedirect("/app/qualcosa", false)).toBe("/login");
  });
  it("loggato su /login va a /app", () => {
    expect(decideRedirect("/login", true)).toBe("/app");
  });
  it("le altre combinazioni non reindirizzano", () => {
    expect(decideRedirect("/app", true)).toBeNull();
    expect(decideRedirect("/login", false)).toBeNull();
    expect(decideRedirect("/registrati", false)).toBeNull();
    expect(decideRedirect("/password-dimenticata", false)).toBeNull();
    expect(decideRedirect("/nuova-password", true)).toBeNull();
    expect(decideRedirect("/auth/callback", false)).toBeNull();
    expect(decideRedirect("/privacy", false)).toBeNull();
  });
  it("la pagina iniziale porta ad Accedi o nell'app", () => {
    expect(decideRedirect("/", false)).toBe("/login");
    expect(decideRedirect("/", true)).toBe("/app");
  });
  it("con la sessione, le pagine per entrare portano nell'app", () => {
    expect(decideRedirect("/registrati", true)).toBe("/app");
    expect(decideRedirect("/password-dimenticata", true)).toBe("/app");
  });
  it("la nuova password richiede la sessione del link", () => {
    expect(decideRedirect("/nuova-password", false)).toBe("/login");
  });
  it("un percorso che inizia con /app ma non e' /app non e' protetto", () => {
    expect(decideRedirect("/applicazione", false)).toBeNull();
  });
});
