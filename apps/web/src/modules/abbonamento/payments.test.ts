import { describe, expect, it } from "vitest";
import { paymentLabel } from "@/lib/stripe";
import { byYear, mergePayments } from "./payments";

const env = { priceId: "price_m", annualPriceId: "price_y" };
const pay = (id: string, paidAt: string) => ({ id, paidAt, amount: 35, label: "Abbonamento mensile", pdf: "stripe.pdf" });

describe("pagamenti e fatture", () => {
  it("il nome dice cosa era: un cambio di piano non e' «mensile»", () => {
    expect(paymentLabel("subscription_update", ["price_m", "price_y"], env)).toBe("Cambio di piano");
    expect(paymentLabel("subscription_cycle", ["price_y"], env)).toBe("Abbonamento annuale");
    expect(paymentLabel("subscription_create", ["price_m"], env)).toBe("Abbonamento mensile");
  });

  it("con la fattura emessa: numero, stato dello SDI e PDF della fattura", () => {
    const [p] = mergePayments([pay("in_1", "2026-12-22T10:00:00Z")], [{ stripe_invoice_id: "in_1", status: "sent", fic_number: "14", sdi_status: "delivered", pdf_url: "fic.pdf" }]);
    expect(p.chip).toBe("Fattura n. 14 · consegnata");
    expect(p.pdf).toBe("fic.pdf");
  });

  it("senza fattura: ricevuta di Stripe; in corso: in preparazione", () => {
    const list = mergePayments([pay("in_1", "2026-12-22T10:00:00Z"), pay("in_2", "2026-11-22T10:00:00Z")], [{ stripe_invoice_id: "in_2", status: "error", fic_number: null, sdi_status: null, pdf_url: null }]);
    expect(list.map((p) => p.chip)).toEqual(["Ricevuta", "Fattura in preparazione"]);
  });

  it("raggruppa per anno", () => {
    expect(byYear([pay("a", "2027-01-22T00:00:00Z"), pay("b", "2026-12-22T00:00:00Z")]).map(([y]) => y)).toEqual(["2027", "2026"]);
  });
});
