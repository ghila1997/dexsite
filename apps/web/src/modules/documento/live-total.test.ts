import { describe, expect, it } from "vitest";
import { formatEuro } from "@/modules/prezzi/format";
import type { PricingContext } from "@/modules/prezzi/pricing";
import { draftFinalPrice, draftLaborRate, liveTotal, type RowDraft } from "./live-total";

const pricing: PricingContext = { markup: 20, hourlyRate: 40, rounding: "cent" };
const draft = (d: Partial<RowDraft>): RowDraft => ({ quantity: "", unit: "pz", unitPrice: "", materialCost: "", ...d });
const e = formatEuro;

describe("liveTotal", () => {
  it("vendita scritta: vince su acquisto + ricarico, per unità", () => {
    const t = liveTotal(draft({ quantity: "8", unitPrice: "35", materialCost: "10" }), pricing);
    expect(t.text).toBe(`8 pz × ${e(35)}/pz = ${e(280)}`);
    expect(t.placeholder).toBeNull();
  });


  it("totale scritto: prezzo finale per unità, tutto compreso (la manodopera non si aggiunge)", () => {
    const d = draft({ quantity: "40", unit: "mq", unitPrice: "5", laborQty: "8", laborIncluded: true, total: "360" });
    expect(draftFinalPrice(d)).toBe(9);
    expect(liveTotal(d, pricing)).toMatchObject({ amount: 360, missing: false });
    expect(liveTotal({ ...d, quantity: "45", total: "405" }, pricing).amount).toBe(405);
  });

  it("totale scritto a corpo: il prezzo è il totale", () => {
    expect(draftFinalPrice(draft({ unit: "", total: "300" }))).toBe(300);
    expect(draftFinalPrice(draft({ total: "trecento" }))).toBeUndefined();
    expect(draftFinalPrice(draft({ total: null }))).toBeNull();
  });

  it("numero non valido", () => {
    expect(liveTotal(draft({ quantity: "8 ore" }), pricing)).toMatchObject({ text: "Scrivi solo numeri (es. 12,50).", missing: true, placeholder: null });
  });

  it("materiale: acquisto più ricarico", () => {
    const t = liveTotal(draft({ quantity: "3", unit: "pz", materialCost: "50" }), pricing);
    expect(t.text).toBe(`3 pz × ${e(60)}/pz = ${e(180)}`);
    expect(t.placeholder).toBe(e(60));
  });

  it("lavorazione senza prezzo", () => {
    expect(liveTotal(draft({ quantity: "20", unit: "mq" }), pricing).missing).toBe(true);
  });

  it("lavorazione a corpo", () => {
    expect(liveTotal(draft({ unit: "", unitPrice: "300" }), pricing).text).toBe(`A corpo: ${e(300)}`);
  });

});

describe("posa inclusa: tariffa e importo della riga", () => {
  const posa = (d: Partial<RowDraft>) => draft({ quantity: "1", unit: "corpo", laborQty: "1,5", laborUnit: "ore", laborIncluded: true, ...d });
  it("la tariffa scritta sostituisce quella delle impostazioni", () => {
    expect(liveTotal(posa({ laborRate: "50" }), pricing).amount).toBe(75);
  });
  it("l'importo scritto vale cosi' com'e' (tariffa = importo / ore)", () => {
    expect(liveTotal(posa({ laborRate: "50", laborTotal: "100" }), pricing).amount).toBe(100);
    expect(draftLaborRate({ laborTotal: "100" }, 1.5)).toBeCloseTo(66.667, 2);
  });
  it("numero non valido: manca il totale", () => {
    expect(liveTotal(posa({ laborRate: "abc" }), pricing)).toMatchObject({ missing: true, amount: null });
  });
});
