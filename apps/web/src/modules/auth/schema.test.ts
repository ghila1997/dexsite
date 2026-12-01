import { describe, expect, it } from "vitest";
import { codeSchema, emailSchema } from "./schema";

describe("emailSchema", () => {
  it("accetta e normalizza un'email valida", () => {
    expect(emailSchema.parse("  Mario@Esempio.IT ")).toBe("mario@esempio.it");
  });
  it("rifiuta email non valide o vuote", () => {
    expect(emailSchema.safeParse("mario").success).toBe(false);
    expect(emailSchema.safeParse("").success).toBe(false);
  });
});

describe("codeSchema", () => {
  it("accetta 6 cifre, anche con spazi", () => {
    expect(codeSchema.parse("123456")).toBe("123456");
    expect(codeSchema.parse(" 123 456 ")).toBe("123456");
  });
  it("rifiuta codici troppo corti, lunghi o non numerici", () => {
    expect(codeSchema.safeParse("12345").success).toBe(false);
    expect(codeSchema.safeParse("1234567").success).toBe(false);
    expect(codeSchema.safeParse("12345a").success).toBe(false);
  });
});
