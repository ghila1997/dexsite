import { describe, expect, it } from "vitest";
import { formatEuro } from "@/modules/prezzi/format";
import type { PricingContext } from "@/modules/prezzi/pricing";
import { draftLaborRate, liveTotal, type RowDraft } from "./live-total";

const pricing: PricingContext = { markup: 20, hourlyRate: 40, dailyRate: 250, rounding: "cent" };
const draft = (d: Partial<RowDraft>): RowDraft => ({ kind: "labor", quantity: "", unit: "ore", unitPrice: "", materialCost: "", ...d });
const e = formatEuro;

describe("liveTotal", () => {
  it("manodopera a ore senza ore: mostra la tariffa e chiede le ore", () => {
    const t = liveTotal(draft({}), pricing);
    expect(t).toMatchObject({ text: `${e(40)}/ora · scrivi le ore`, missing: true, placeholder: `${e(40)}/ora` });
  });

  it("manodopera a ore con le ore: il conto con la tariffa", () => {
    expect(liveTotal(draft({ quantity: "8" }), pricing).text).toBe(`8 ore × ${e(40)}/ora = ${e(320)}`);
  });

  it("le ore con la virgola", () => {
    expect(liveTotal(draft({ quantity: "2,5" }), pricing).text).toBe(`2,5 ore × ${e(40)}/ora = ${e(100)}`);
  });

  it("una giornata al singolare", () => {
    expect(liveTotal(draft({ quantity: "1", unit: "giornate" }), pricing).text).toBe(`1 giornata × ${e(250)}/giornata = ${e(250)}`);
  });

  it("prezzo scritto: vince sulla tariffa, sempre per unità (€/ora)", () => {
    const t = liveTotal(draft({ quantity: "8", unitPrice: "35" }), pricing);
    expect(t.text).toBe(`8 ore × ${e(35)}/ora = ${e(280)}`);
    expect(t.placeholder).toBeNull();
  });

  it("tariffa non impostata: lo dice", () => {
    const t = liveTotal(draft({ quantity: "8" }), { ...pricing, hourlyRate: null });
    expect(t.missing).toBe(true);
    expect(t.text).toContain("non impostata");
  });

  it("numero non valido", () => {
    expect(liveTotal(draft({ quantity: "8 ore" }), pricing)).toMatchObject({ text: "Scrivi solo numeri (es. 12,50).", missing: true, placeholder: null });
  });

  it("materiale: acquisto più ricarico", () => {
    const t = liveTotal(draft({ kind: "material", quantity: "3", unit: "pz", materialCost: "50" }), pricing);
    expect(t.text).toBe(`3 pz × ${e(60)}/pz = ${e(180)}`);
    expect(t.placeholder).toBe(e(60));
  });

  it("lavorazione senza prezzo", () => {
    expect(liveTotal(draft({ kind: "work", quantity: "20", unit: "mq" }), pricing).missing).toBe(true);
  });

  it("lavorazione a corpo", () => {
    expect(liveTotal(draft({ kind: "work", unit: "", unitPrice: "300" }), pricing).text).toBe(`A corpo: ${e(300)}`);
  });

  it("lavorazione: il costo del materiale dentro non fa il prezzo", () => {
    expect(liveTotal(draft({ kind: "work", quantity: "20", unit: "mq", materialCost: "100" }), pricing).missing).toBe(true);
  });
  it("totale a parte: il conto senza il totale e l'importo", () => {
    const t = liveTotal(draft({ quantity: "8" }), pricing);
    expect(t.amount).toBe(320);
    expect(t.formula).not.toContain("=");
    expect(liveTotal(draft({ quantity: "8 ore" }), pricing).amount).toBeNull();
  });
});

describe("posa inclusa: tariffa e importo della riga", () => {
  const posa = (d: Partial<RowDraft>) => draft({ kind: "work", quantity: "1", unit: "corpo", laborQty: "1,5", laborUnit: "ore", laborIncluded: true, ...d });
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
