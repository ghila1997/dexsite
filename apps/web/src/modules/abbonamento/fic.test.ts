import { describe, expect, it, vi } from "vitest";
import { buildInvoice, ficEnv, issueInvoice, type IssueDeps } from "./fic";
import { EMPTY_DETAILS, type BillingDetails } from "./fiscal";

const company: BillingDetails = { ...EMPTY_DETAILS, companyName: "Rossi Impianti", vatNumber: "01234567897", addressLine: "Via Roma 12", postalCode: "81100", city: "Caserta", province: "CE", sdiCode: "M5UXCR1" };
const env = { vatId: 7, paymentAccountId: null };
const input = (amount: number, details = company) => ({ details, amount, date: "2026-12-22", label: "Abbonamento annuale", period: "dal 22 dicembre 2026 al 21 dicembre 2027" });

describe("fattura per Fatture in Cloud", () => {
  it("spenta senza token, azienda o aliquota", () => {
    expect(ficEnv({})).toBeNull();
    expect(ficEnv({ FIC_ACCESS_TOKEN: "t", FIC_COMPANY_ID: "1" })).toBeNull();
    expect(ficEnv({ FIC_ACCESS_TOKEN: "t", FIC_COMPANY_ID: "1", FIC_VAT_ID: "7" })).toEqual({ token: "t", companyId: "1", vatId: 7, paymentAccountId: null });
  });

  it("annuale: marca da bollo compresa, il totale resta 350", () => {
    const b = buildInvoice(input(350), env).data;
    expect(b.items_list[0].net_price).toBe(348);
    expect(b.stamp_duty).toBe(2);
    expect(b.payments_list[0].amount).toBe(350);
    expect(b.entity.ei_code).toBe("M5UXCR1");
    expect(b.items_list[0].vat.id).toBe(7);
  });

  it("mensile: sotto 77,47 € niente bollo", () => {
    const b = buildInvoice(input(35), env).data;
    expect(b.items_list[0].net_price).toBe(35);
    expect("stamp_duty" in b).toBe(false);
  });

  it("privato: nome e cognome, codice fiscale, codice destinatario generico", () => {
    const person = { ...company, kind: "person" as const, firstName: "Mario", lastName: "Rossi", taxCode: "RSSMRA80A01H501U" };
    const e = buildInvoice(input(35, person), env).data.entity;
    expect(e.name).toBe("Mario Rossi");
    expect(e.tax_code).toBe("RSSMRA80A01H501U");
    expect(e.vat_number).toBe("");
    expect(e.ei_code).toBe("0000000");
  });
});

function deps(row: { status: string; fic_document_id: number | null } | null, over: Partial<IssueDeps> = {}) {
  const d: IssueDeps = {
    claim: vi.fn(async () => (row ? { ...row, ownerId: "u1" } : null)),
    loadDetails: vi.fn(async () => company),
    input: () => input(35),
    update: vi.fn(async () => {}),
    create: vi.fn(async () => ({ id: 99, number: "14", pdf: "fic.pdf" })),
    send: vi.fn(async () => {}),
    ...over,
  };
  return d;
}

describe("emissione della fattura", () => {
  it("crea, salva il numero e invia allo SDI", async () => {
    const d = deps({ status: "pending", fic_document_id: null });
    expect(await issueInvoice(d, env)).toBe("sent");
    expect(d.update).toHaveBeenCalledWith(expect.objectContaining({ status: "issued", fic_number: "14" }));
    expect(d.send).toHaveBeenCalledWith(99);
  });

  it("avviso ripetuto: gia' inviata, non si rifa'", async () => {
    const d = deps({ status: "sent", fic_document_id: 99 });
    expect(await issueInvoice(d, env)).toBe("already");
    expect(d.create).not.toHaveBeenCalled();
  });

  it("gia' creata ma non inviata: si ritenta solo l'invio", async () => {
    const d = deps({ status: "issued", fic_document_id: 99 });
    expect(await issueInvoice(d, env)).toBe("sent");
    expect(d.create).not.toHaveBeenCalled();
    expect(d.send).toHaveBeenCalledWith(99);
  });

  it("errore di Fatture in Cloud: scritto sulla riga e rilanciato (Stripe riprova)", async () => {
    const d = deps({ status: "pending", fic_document_id: null }, { create: vi.fn(async () => Promise.reject(new Error("Fatture in Cloud 500: errore"))) });
    await expect(issueInvoice(d, env)).rejects.toThrow();
    expect(d.update).toHaveBeenCalledWith(expect.objectContaining({ status: "error" }));
  });

  it("senza dati di fatturazione: non si ritenta", async () => {
    const d = deps({ status: "pending", fic_document_id: null }, { loadDetails: vi.fn(async () => null) });
    expect(await issueInvoice(d, env)).toBe("no_details");
    expect(d.create).not.toHaveBeenCalled();
  });
});
