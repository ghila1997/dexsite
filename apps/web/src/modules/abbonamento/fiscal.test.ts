import { describe, expect, it } from "vitest";
import { billingErrors, billingLines, EMPTY_DETAILS, fromRow, readBillingForm, toRow, validPersonTaxCode, validVat, type BillingDetails } from "./fiscal";

const company: BillingDetails = {
  ...EMPTY_DETAILS,
  companyName: "Rossi Impianti di Mario Rossi",
  vatNumber: "01234567897",
  addressLine: "Via Roma 12",
  postalCode: "81100",
  city: "Caserta",
  province: "CE",
  sdiCode: "M5UXCR1",
};

describe("controlli fiscali", () => {
  it("partita IVA: 11 cifre e cifra di controllo", () => {
    expect(validVat("01234567897")).toBe(true);
    expect(validVat("01234567890")).toBe(false);
    expect(validVat("1234567897")).toBe(false);
  });

  it("codice fiscale di una persona, anche con il carattere di controllo sbagliato", () => {
    expect(validPersonTaxCode("RSSMRA80A01H501U")).toBe(true);
    expect(validPersonTaxCode("RSSMRA80A01H501A")).toBe(false);
    expect(validPersonTaxCode("RSSMRA80A01H50")).toBe(false);
  });
});

describe("modulo dei dati di fatturazione", () => {
  it("pulisce: spazi, IT davanti alla partita IVA, maiuscole", () => {
    const f = new FormData();
    f.set("kind", "company");
    f.set("vat_number", " IT 012 345 678 97 ");
    f.set("province", "ce");
    f.set("sdi_code", "m5uxcr1");
    f.set("pec", " Mario@PEC.it ");
    const d = readBillingForm(f);
    expect(d.vatNumber).toBe("01234567897");
    expect(d.province).toBe("CE");
    expect(d.sdiCode).toBe("M5UXCR1");
    expect(d.pec).toBe("mario@pec.it");
  });

  it("azienda completa: nessun errore; SDI e PEC facoltativi", () => {
    expect(billingErrors(company)).toEqual({});
    expect(billingErrors({ ...company, sdiCode: "" })).toEqual({});
  });

  it("azienda: partita IVA inesistente, CAP e provincia sbagliati", () => {
    const e = billingErrors({ ...company, vatNumber: "01234567890", postalCode: "811", province: "C" });
    expect(e.vatNumber).toMatch(/non esiste/);
    expect(e.postalCode).toBeDefined();
    expect(e.province).toBeDefined();
  });

  it("privato: nome, cognome e codice fiscale; dice quanti caratteri mancano", () => {
    const person = { ...company, kind: "person" as const, firstName: "Mario", lastName: "Rossi", taxCode: "RSSMRA80A01H501" };
    expect(billingErrors(person).taxCode).toBe("Il codice fiscale ha 16 caratteri: ne manca 1.");
    expect(billingErrors({ ...person, taxCode: "RSSMRA80A01H501U" })).toEqual({});
  });

  it("nel database i campi dell'altro tipo restano vuoti, e si rileggono uguali", () => {
    const row = toRow({ ...company, kind: "person", firstName: "Mario", lastName: "Rossi", taxCode: "RSSMRA80A01H501U" });
    expect(row.company_name).toBeNull();
    expect(row.vat_number).toBeNull();
    expect(row.sdi_code).toBeNull();
    expect(fromRow(toRow(company))).toEqual(company);
  });

  it("le righe della fattura", () => {
    expect(billingLines(company)).toEqual(["Via Roma 12, 81100 Caserta (CE)", "P.IVA 01234567897 · SDI M5UXCR1"]);
  });
});
