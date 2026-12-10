import { describe, expect, it } from "vitest";
import { emailSchema, passwordSchema, signupError, signupSchema } from "./schema";

describe("emailSchema", () => {
  it("accetta e normalizza un'email valida", () => {
    expect(emailSchema.parse("  Mario@Esempio.IT ")).toBe("mario@esempio.it");
  });
  it("rifiuta email non valide o vuote", () => {
    expect(emailSchema.safeParse("mario").success).toBe(false);
    expect(emailSchema.safeParse("").success).toBe(false);
  });
});

describe("passwordSchema", () => {
  it("accetta almeno 8 caratteri e non li modifica", () => {
    expect(passwordSchema.parse("  abc 12345 ")).toBe("  abc 12345 ");
  });
  it("rifiuta password troppo corte", () => {
    expect(passwordSchema.safeParse("1234567").success).toBe(false);
    expect(passwordSchema.safeParse("").success).toBe(false);
  });
});

describe("signupSchema", () => {
  const ok = { firstName: " Marco ", lastName: "Rossi", businessName: " Rossi Tinteggiature ", phone: "", email: "A@B.it", password: "12345678", terms: true };
  it("accetta e pulisce i dati", () => {
    expect(signupSchema.parse(ok)).toEqual({
      firstName: "Marco",
      lastName: "Rossi",
      businessName: "Rossi Tinteggiature",
      phone: null,
      email: "a@b.it",
      password: "12345678",
      terms: true,
    });
  });
  it("il nome dell'impresa e' obbligatorio", () => {
    expect(signupError({ ...ok, businessName: "   " })).toBe("Scrivi il nome dell'impresa.");
    expect(signupError({ ...ok, firstName: " " })).toBe("Scrivi il tuo nome.");
    expect(signupError({ ...ok, lastName: "" })).toBe("Scrivi il tuo cognome.");
  });
  it("senza consenso non si procede", () => {
    expect(signupError({ ...ok, terms: false })).toBe("Per continuare accetta privacy e condizioni d'uso.");
  });
  it("messaggi in italiano per email e password", () => {
    expect(signupError({ ...ok, email: "x" })).toBe("Inserisci un'email valida.");
    expect(signupError({ ...ok, password: "123" })).toBe("La password deve avere almeno 8 caratteri.");
  });
  it("tutto giusto: nessun errore", () => {
    expect(signupError(ok)).toBeNull();
  });
});
