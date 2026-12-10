import { describe, expect, it } from "vitest";
import { buildClientQuote } from "./build";
import { priceLevel, viewPatch } from "./price-view";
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
function apply(base: QuoteSettings, patch: ReturnType<typeof viewPatch>): QuoteSettings {
  return { ...base, groupMode: patch.group_mode, groupSettings: patch.group_settings };
}

describe("come il cliente vede il preventivo: divisione e prezzi", () => {
  it("riconosce i prezzi dai campi salvati", () => {
    expect(priceLevel(s())).toBe("items");
    expect(priceLevel(s({ groupSettings: { "*": { totalOnly: true } } }))).toBe("total");
    expect(priceLevel(s({ groupMode: "room", groupSettings: { "*": { totalOnly: true } } }))).toBe("total");
    // I preventivi di prima "per ambiente" con qualche stanza a solo totale.
    expect(priceLevel(s({ groupMode: "room", groupSettings: { bagno: { totalOnly: true } } }))).toBe("groups");
    expect(priceLevel(s({ groupMode: "room", groupSettings: { bagno: { totalOnly: false } } }))).toBe("items");
    // Le scelte dell'altra divisione non contano.
    expect(priceLevel(s({ groupMode: "kind", groupSettings: { bagno: { totalOnly: true } } }))).toBe("items");
  });

  it("solo totale senza divisione: niente prezzi sulle voci, il totale resta giusto", () => {
    const items = [voce("Bagno", 100), voce("Cucina", 50)];
    const q = buildClientQuote(items, apply(s(), viewPatch("none", "total", {}, [])));
    expect(q.groups).toHaveLength(1);
    expect(q.groups[0].lines.every((l) => !l.showPrice)).toBe(true);
    expect(q.subtotal).toBe(150);
  });

  it("per ambiente con solo totale finale: le stanze restano, senza prezzi ne' totali di stanza", () => {
    const items = [voce("Bagno", 100), voce("Cucina", 50)];
    const q = buildClientQuote(items, apply(s(), viewPatch("room", "total", {}, [])));
    expect(q.groups.map((g) => [g.label, g.totalOnly, g.showTotal])).toEqual([
      ["Bagno", true, false],
      ["Cucina", true, false],
    ]);
    expect(q.groups.flatMap((g) => g.lines).every((l) => !l.showPrice)).toBe(true);
    expect(q.subtotal).toBe(150);
  });

  it("per ambiente con il prezzo su ogni riga: prezzi ovunque e totale di ogni stanza", () => {
    const items = [voce("Bagno", 100), voce("Cucina", 50)];
    const q = buildClientQuote(items, apply(s({ groupSettings: { bagno: { totalOnly: true } } }), viewPatch("room", "items", { bagno: { totalOnly: true } }, [])));
    expect(q.groups.map((g) => [g.label, g.totalOnly, g.showTotal])).toEqual([
      ["Bagno", false, true],
      ["Cucina", false, true],
    ]);
  });

  it("totale di ogni gruppo: le stanze scelte perdono i prezzi, quelle nuove partono senza", () => {
    const items = [voce("Bagno", 100), voce("Cucina", 50), voce("Sala", 20)];
    const patch = viewPatch("room", "groups", {}, [
      { key: "bagno", totalOnly: true },
      { key: "cucina", totalOnly: false },
    ]);
    const q = buildClientQuote(items, apply(s(), patch));
    expect(q.groups.map((g) => [g.label, g.totalOnly])).toEqual([
      ["Bagno", true],
      ["Cucina", false],
      ["Sala", true],
    ]);
    expect(priceLevel(apply(s(), patch))).toBe("groups");
  });

  it("totale di ogni gruppo senza divisione vale come prezzo su ogni riga", () => {
    expect(viewPatch("none", "groups", {}, [])).toEqual({ group_mode: "none", group_settings: { "*": { totalOnly: false } } });
  });

  it("il patch si rilegge uguale dal database", () => {
    for (const [mode, level] of [["none", "total"], ["room", "total"], ["kind", "groups"], ["room", "items"]] as const) {
      const patch = viewPatch(mode, level, {}, [{ key: mode === "kind" ? "tipo:work" : "bagno", totalOnly: true }]);
      const row = { ...dbRow(), group_mode: patch.group_mode, group_settings: patch.group_settings };
      const back = rowToSettings(row, null);
      expect([back.groupMode, priceLevel(back)]).toEqual([mode, level]);
    }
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
