import { describe, expect, it } from "vitest";
import { buildClientQuote } from "./build";
import { priceView, priceViewPatch } from "./price-view";
import { rowToSettings } from "./settings";
import { DEFAULT_SETTINGS, type QuoteSettings } from "./types";
import type { DocItem } from "@/modules/documento/types";

const s = (p: Partial<QuoteSettings> = {}): QuoteSettings => ({ ...DEFAULT_SETTINGS, ...p });

let seq = 0;
function voce(room: string | null, price: number): DocItem {
  seq += 1;
  return { id: `v${seq}`, zone: "items", title: `Voce ${seq}`, includedMaterial: null, materialIncluded: false, detail: null, room, quantity: 1, unit: "pz", visibility: "pdf", excluded: false, touched: false, done: false, blocksPrice: false, linkedItemId: null, sortOrder: seq, catalogItemId: null, catalogGuessId: null, unitPrice: price, materialCost: null, spokenPrice: null, spokenTitle: null, kind: "work" };
}

/** Applica il patch come farebbe il database e rilegge le impostazioni. */
function apply(base: QuoteSettings, patch: ReturnType<typeof priceViewPatch>): QuoteSettings {
  return { ...base, groupMode: patch.group_mode, groupSettings: patch.group_settings };
}

describe("come il cliente vede i prezzi", () => {
  it("riconosce la scelta dai campi salvati", () => {
    expect(priceView(s())).toBe("items");
    expect(priceView(s({ groupSettings: { "*": { totalOnly: true } } }))).toBe("total");
    expect(priceView(s({ groupMode: "room", groupSettings: { "*": { totalOnly: true } } }))).toBe("room");
  });

  it("solo il totale: niente prezzi sulle voci, il totale resta giusto", () => {
    const items = [voce("Bagno", 100), voce("Cucina", 50)];
    const q = buildClientQuote(items, apply(s({ groupMode: "room" }), priceViewPatch("total", {}, [])));
    expect(q.groups).toHaveLength(1);
    expect(q.groups[0].totalOnly).toBe(true);
    expect(q.groups[0].lines.every((l) => !l.showPrice)).toBe(true);
    expect(q.subtotal).toBe(150);
  });

  it("per stanza: solo le stanze scelte perdono i prezzi delle voci", () => {
    const items = [voce("Bagno", 100), voce("Cucina", 50)];
    const patch = priceViewPatch("room", {}, [
      { key: "bagno", totalOnly: true },
      { key: "cucina", totalOnly: false },
    ]);
    const q = buildClientQuote(items, apply(s(), patch));
    expect(q.groups.map((g) => [g.label, g.totalOnly])).toEqual([
      ["Bagno", true],
      ["Cucina", false],
    ]);
  });

  it("voce per voce dopo solo il totale: tornano i prezzi, le stanze si ricordano", () => {
    const before = { "*": { totalOnly: true }, bagno: { totalOnly: true } };
    const patch = priceViewPatch("items", before, []);
    expect(patch).toEqual({ group_mode: "none", group_settings: { "*": { totalOnly: false }, bagno: { totalOnly: true } } });
    expect(priceView(apply(s(), patch))).toBe("items");
  });

  it("per tipo: si salva come gruppo 'kind', le stanze si ricordano e si rilegge dal database", () => {
    const before = { bagno: { totalOnly: true } };
    const patch = priceViewPatch("kind", before, [{ key: "tipo:material", totalOnly: true }]);
    expect(patch).toEqual({
      group_mode: "kind",
      group_settings: { "*": { totalOnly: false }, bagno: { totalOnly: true }, "tipo:material": { totalOnly: true } },
    });
    const row = { ...dbRow(), group_mode: patch.group_mode, group_settings: patch.group_settings };
    expect(priceView(rowToSettings(row, null))).toBe("kind");
  });

  it("il patch si rilegge uguale dal database", () => {
    const patch = priceViewPatch("total", {}, []);
    const row = { ...dbRow(), group_mode: patch.group_mode, group_settings: patch.group_settings };
    expect(priceView(rowToSettings(row, null))).toBe("total");
  });
});

function dbRow(): Parameters<typeof rowToSettings>[0] {
  return {
    material_markup: null,
    hourly_rate: null,
    daily_rate: null,
    price_rounding: "cent",
    vat_rate: 22,
    discount: null,
    group_mode: "none",
    group_settings: {},
    included_notes: null,
    excluded_notes: null,
    conditions: null,
  } as Parameters<typeof rowToSettings>[0];
}
