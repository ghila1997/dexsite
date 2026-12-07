import { describe, expect, it } from "vitest";
import { buildClientQuote } from "./build";
import { discountForTarget, discountFromPct, totalsWith } from "./final-price";
import { DEFAULT_SETTINGS } from "./types";
import type { DocItem } from "@/modules/documento/types";

function voce(price: number): DocItem {
  return { id: `v${price}`, zone: "items", title: "Voce", includedMaterial: null, materialIncluded: false, detail: null, room: null, quantity: 1, unit: "pz", visibility: "pdf", excluded: false, touched: false, done: false, blocksPrice: false, linkedItemId: null, sortOrder: 1, catalogItemId: null, catalogGuessId: null, unitPrice: price, materialCost: null, spokenPrice: null, spokenTitle: null, kind: "work" };
}

describe("prezzo finale -> sconto", () => {
  it("IVA esclusa: lo sconto e' la differenza", () => {
    const r = discountForTarget(1625, 1500, 22, false);
    expect(r).toMatchObject({ ok: true, discount: 125, taxable: 1500, vat: 330, total: 1830 });
    if (r.ok) expect(r.pct).toBeCloseTo(0.0769, 3);
  });

  it("IVA inclusa: il totale torna esatto anche quando la divisione non e' tonda", () => {
    for (const [sub, target, vat] of [
      [1625, 1800, 22],
      [1625, 1777, 22],
      [999.99, 1000, 10],
      [3333.33, 3999, 22],
    ] as const) {
      const r = discountForTarget(sub, target, vat, true);
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.total).toBe(target);
    }
  });

  it("lo stesso sconto rifatto dal preventivo da' lo stesso totale", () => {
    const r = discountForTarget(1625, 1800, 22, true);
    if (!r.ok) throw new Error("atteso ok");
    const q = buildClientQuote([voce(1500), voce(125)], { ...DEFAULT_SETTINGS, vatRate: 22, discount: r.discount });
    expect(q.total).toBe(1800);
  });

  it("cifra uguale alle voci: sconto zero", () => {
    expect(discountForTarget(1625, 1625, 22, false)).toMatchObject({ ok: true, discount: 0 });
  });

  it("cifra sopra le voci o non valida: niente", () => {
    expect(discountForTarget(1625, 1700, 22, false)).toEqual({ ok: false, reason: "above" });
    expect(discountForTarget(1625, -1, 22, false)).toEqual({ ok: false, reason: "invalid" });
    expect(discountForTarget(0, 100, 22, false)).toEqual({ ok: false, reason: "invalid" });
  });

  it("sconto in percentuale", () => {
    expect(discountFromPct(1625, 10)).toBe(162.5);
    expect(discountFromPct(1625, 120)).toBeNull();
  });

  it("totalsWith non supera il totale delle voci", () => {
    expect(totalsWith(100, 150, 22)).toEqual({ discount: 100, taxable: 0, vat: 0, total: 0 });
  });
});
