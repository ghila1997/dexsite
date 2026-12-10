import { describe, expect, it } from "vitest";
import { normalizeVat, readDetails } from "./details";

describe("intestazione delle ricevute", () => {
  it("partita IVA: con o senza IT, con spazi; vuota si toglie; sbagliata no", () => {
    expect(normalizeVat("01234567890")).toBe("IT01234567890");
    expect(normalizeVat(" it 012 345 678 90 ")).toBe("IT01234567890");
    expect(normalizeVat("")).toBeNull();
    expect(normalizeVat("1234")).toBe("invalid");
    expect(normalizeVat("RSSMRA80A01H501U")).toBe("invalid");
  });

  it("il nome e' obbligatorio, la provincia diventa la sigla", () => {
    const f = new FormData();
    f.set("name", "  Rossi Impianti ");
    f.set("province", "ce");
    expect(readDetails(f)?.name).toBe("Rossi Impianti");
    expect(readDetails(f)?.province).toBe("CE");
    expect(readDetails(new FormData())).toBeNull();
  });
});
