import { describe, expect, it } from "vitest";
import { clientFormSchema } from "./schema";

describe("clientFormSchema", () => {
  it("accetta nome e indirizzo, i campi vuoti diventano null", () => {
    const r = clientFormSchema.parse({ name: "  Mario Rossi ", phone: "", email: "", notes: "", address: " Via Roma 1 ", tax_code: "", vat_number: " " });
    expect(r).toEqual({ name: "Mario Rossi", phone: null, email: null, notes: null, address: "Via Roma 1", tax_code: null, vat_number: null });
  });
  it("codice fiscale e partita IVA: maiuscoli e senza spazi", () => {
    const r = clientFormSchema.parse({ name: "A", tax_code: " rssmra 80a01 h501u ", vat_number: "it 0123 4567 890" });
    expect(r.tax_code).toBe("RSSMRA80A01H501U");
    expect(r.vat_number).toBe("IT01234567890");
    expect(clientFormSchema.safeParse({ name: "A", tax_code: "X".repeat(33) }).success).toBe(false);
  });
  it("normalizza l'email e tiene telefono e note", () => {
    const r = clientFormSchema.parse({
      name: "A",
      phone: " 333 1234567 ",
      email: "Mario@Esempio.IT",
      notes: "citofono rotto",
      address: "Via X",
    });
    expect(r.email).toBe("mario@esempio.it");
    expect(r.phone).toBe("333 1234567");
    expect(r.notes).toBe("citofono rotto");
  });
  it("richiede solo il nome: l'indirizzo del cliente e' facoltativo", () => {
    expect(clientFormSchema.safeParse({ name: "", address: "Via X" }).success).toBe(false);
    expect(clientFormSchema.parse({ name: "A", address: "  " }).address).toBeNull();
  });
  it("rifiuta un'email non valida", () => {
    expect(clientFormSchema.safeParse({ name: "A", address: "Via X", email: "non-email" }).success).toBe(false);
  });
});
