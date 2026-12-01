import { describe, expect, it } from "vitest";
import { clientFormSchema } from "./schema";

describe("clientFormSchema", () => {
  it("accetta nome e indirizzo, i campi vuoti diventano null", () => {
    const r = clientFormSchema.parse({ name: "  Mario Rossi ", phone: "", email: "", notes: "", address: " Via Roma 1 " });
    expect(r).toEqual({ name: "Mario Rossi", phone: null, email: null, notes: null, address: "Via Roma 1" });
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
  it("richiede nome e indirizzo", () => {
    expect(clientFormSchema.safeParse({ name: "", address: "Via X" }).success).toBe(false);
    expect(clientFormSchema.safeParse({ name: "A", address: "  " }).success).toBe(false);
  });
  it("rifiuta un'email non valida", () => {
    expect(clientFormSchema.safeParse({ name: "A", address: "Via X", email: "non-email" }).success).toBe(false);
  });
});
