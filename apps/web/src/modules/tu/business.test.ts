import { describe, expect, it } from "vitest";
import { initials, logoExt, parseBusiness } from "./business";

describe("initials", () => {
  it("due parole: le due iniziali", () => expect(initials("Imbiancature Rossi", null)).toBe("IR"));
  it("una parola: le prime due lettere", () => expect(initials("Rossi", null)).toBe("RO"));
  it("senza nome: dall'email", () => expect(initials(null, "mario@x.it")).toBe("MA"));
  it("niente: punto interrogativo", () => expect(initials("", "")).toBe("?"));
  it("ignora simboli", () => expect(initials("& Figli", null)).toBe("FI"));
});

describe("parseBusiness", () => {
  it("vuoto diventa null e gli spazi si tolgono", () => {
    const r = parseBusiness({ first_name: " Marco ", last_name: "", business_name: "  Rossi ", vat_number: "", phone: " ", contact_email: "", address: "" });
    expect(r).toEqual({ ok: true, value: { first_name: "Marco", last_name: null, business_name: "Rossi", vat_number: null, phone: null, contact_email: null, address: null } });
  });
  it("rifiuta un'email sbagliata", () => {
    expect(parseBusiness({ contact_email: "mario" }).ok).toBe(false);
  });
  it("rifiuta un campo troppo lungo", () => {
    expect(parseBusiness({ business_name: "a".repeat(101) }).ok).toBe(false);
  });
});

describe("logoExt", () => {
  it("solo png e jpeg (il PDF non legge il webp)", () => {
    expect(logoExt("image/png")).toBe("png");
    expect(logoExt("image/jpeg")).toBe("jpg");
    expect(logoExt("image/webp")).toBeNull();
    expect(logoExt("image/svg+xml")).toBeNull();
  });
});
