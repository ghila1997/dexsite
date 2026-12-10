import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "./types";
import { currentPricingPatch, newQuoteFields, pricingChanged, rowToSettings, settingsFor, toVatRate } from "./settings";

const row = {
  id: "q",
  owner_id: "o",
  inspection_id: "i",
  group_mode: "room",
  vat_rate: 10,
  discount: 50,
  included_notes: "Smaltimento",
  excluded_notes: null,
  conditions: "30 giorni",
  group_settings: { cucina: { totalOnly: true } },
  created_at: "",
  updated_at: "",
  material_markup: 25,
  hourly_rate: 40,
  daily_rate: 250,
  price_rounding: "ten_cents",
  status: "draft",
  sent_at: null,
  decided_at: null,
  lost_reason: null,
  number: null,
  number_year: null,
  sent_snapshot: null,
};

const profile = { hourly_rate: 40, daily_rate: 250, default_markup: 25, price_rounding: "ten_cents", default_vat_rate: 22 };

describe("rowToSettings", () => {
  it("dal preventivo IVA, sconto, testi e vista; dal listino ricarico, tariffe e arrotondamento", () => {
    // Da preparare: le colonne di prezzo del preventivo (material_markup ecc.) non contano.
    expect(rowToSettings({ ...row, material_markup: 99, hourly_rate: 1, daily_rate: 1, price_rounding: "euro" }, profile)).toEqual({
      groupMode: "room",
      vatRate: 10,
      discount: 50,
      includedNotes: "Smaltimento",
      excludedNotes: null,
      conditions: "30 giorni",
      groupSettings: { cucina: { totalOnly: true } },
      markup: 25,
      hourlyRate: 40,
      dailyRate: 250,
      rounding: "ten_cents",
    });
  });
  it("inviato, accettato o perso: i prezzi fissati sul preventivo, non quelli del listino di oggi", () => {
    const fixed = { ...row, material_markup: 10, hourly_rate: 35, daily_rate: 200, price_rounding: "euro" };
    for (const status of ["sent", "accepted", "lost"]) {
      const s = rowToSettings({ ...fixed, status }, profile);
      expect([s.markup, s.hourlyRate, s.dailyRate, s.rounding]).toEqual([10, 35, 200, "euro"]);
    }
  });
  it("pricingChanged: solo per i preventivi usciti, e solo se il listino e' diverso", () => {
    expect(pricingChanged({ ...row, material_markup: 1 }, profile)).toBe(false); // bozza: segue gia' il listino
    expect(pricingChanged({ ...row, status: "sent" }, profile)).toBe(false);
    expect(pricingChanged({ ...row, status: "sent", material_markup: 30 }, profile)).toBe(true);
    expect(pricingChanged({ ...row, status: "sent", daily_rate: null }, profile)).toBe(true);
    expect(pricingChanged({ ...row, status: "sent", price_rounding: "cent" }, profile)).toBe(true);
  });
  it("currentPricingPatch porta il preventivo ai prezzi del listino", () => {
    const patch = currentPricingPatch({ ...profile, default_markup: 30 });
    expect(patch).toEqual({ material_markup: 30, hourly_rate: 40, daily_rate: 250, price_rounding: "ten_cents" });
    expect(pricingChanged({ ...row, status: "sent", ...patch }, { ...profile, default_markup: 30 })).toBe(false);
  });
  it("valori inattesi -> predefiniti", () => {
    const s = rowToSettings({ ...row, group_mode: "boh", vat_rate: 15, group_settings: "x" }, { price_rounding: "x" });
    expect(s.rounding).toBe("cent");
    expect(s.groupMode).toBe("none");
    expect(s.vatRate).toBe(22);
    expect(s.groupSettings).toEqual({});
    expect(s.markup).toBeNull();
  });
  it("toVatRate", () => {
    expect(toVatRate(4)).toBe(4);
    expect(toVatRate(0)).toBe(0);
    expect(toVatRate(null)).toBe(22);
  });
});

describe("settingsFor", () => {
  it("usa il preventivo se esiste, con i prezzi del listino", () => {
    expect(settingsFor(row, profile)).toEqual(rowToSettings(row, profile));
  });
  it("senza preventivo: quelle con cui nascera'", () => {
    expect(settingsFor(null, { hourly_rate: 35, daily_rate: 250, default_vat_rate: 10 })).toEqual({
      ...DEFAULT_SETTINGS,
      hourlyRate: 35,
      dailyRate: 250,
      vatRate: 10,
    });
    expect(settingsFor(null, null)).toEqual(DEFAULT_SETTINGS);
  });
});

describe("newQuoteFields", () => {
  it("copia IVA, testi e vista dei prezzi dal profilo", () => {
    expect(
      newQuoteFields("i", {
        default_vat_rate: 10,
        default_conditions: "Validità 30 giorni",
        default_included_notes: "Pulizia finale",
        default_excluded_notes: "Opere murarie",
        default_price_view: "total",
      }),
    ).toEqual({
      inspection_id: "i",
      vat_rate: 10,
      conditions: "Validità 30 giorni",
      included_notes: "Pulizia finale",
      excluded_notes: "Opere murarie",
      group_mode: "none",
      group_settings: { "*": { totalOnly: true } },
    });
  });
  it("profilo vuoto: voce per voce, IVA 22, niente testi", () => {
    expect(newQuoteFields("i", null)).toMatchObject({ vat_rate: 22, group_mode: "none", conditions: null, included_notes: null, group_settings: { "*": { totalOnly: false } } });
    const room = newQuoteFields("i", { default_group_mode: "room", default_price_view: "groups" });
    expect(room.group_mode).toBe("room");
    expect(room.group_settings).toEqual({ "*": { totalOnly: false }, "*gruppi": { totalOnly: true } });
    expect(newQuoteFields("i", { default_group_mode: "room", default_price_view: "total" }).group_settings).toMatchObject({ "*": { totalOnly: true } });
  });
});
