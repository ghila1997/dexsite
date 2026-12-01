import { describe, expect, it } from "vitest";
import { emailSchema, passwordSchema } from "./schema";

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
