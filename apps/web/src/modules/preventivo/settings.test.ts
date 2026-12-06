import { describe, expect, it } from "vitest";
import { pricingFor, rowToSettings, toVatRate } from "./settings";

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
  labor_unit: "day",
  price_rounding: "ten_cents",
};

describe("rowToSettings", () => {
  it("mappa i campi", () => {
    expect(rowToSettings(row)).toEqual({
      groupMode: "room",
      vatRate: 10,
      discount: 50,
      includedNotes: "Smaltimento",
      excludedNotes: null,
      conditions: "30 giorni",
      groupSettings: { cucina: { totalOnly: true } },
      markup: 25,
      rate: 40,
      laborUnit: "day",
      rounding: "ten_cents",
    });
  });
  it("valori inattesi -> predefiniti", () => {
    const s = rowToSettings({ ...row, group_mode: "boh", vat_rate: 15, group_settings: "x", labor_unit: "mese", price_rounding: "x" });
    expect(s.laborUnit).toBe("hour");
    expect(s.rounding).toBe("cent");
    expect(s.groupMode).toBe("none");
    expect(s.vatRate).toBe(22);
    expect(s.groupSettings).toEqual({});
  });
  it("toVatRate", () => {
    expect(toVatRate(4)).toBe(4);
    expect(toVatRate(0)).toBe(0);
    expect(toVatRate(null)).toBe(22);
  });
});

describe("pricingFor", () => {
  it("usa il preventivo se esiste, non il profilo", () => {
    expect(pricingFor(row, { hourly_rate: 35, labor_unit: "hour" })).toEqual({ markup: 25, rate: 40, laborUnit: "day", rounding: "ten_cents" });
  });
  it("senza preventivo: tariffa e unita' del profilo, materiale al costo", () => {
    expect(pricingFor(null, { hourly_rate: 35, labor_unit: "day" })).toEqual({ markup: null, rate: 35, laborUnit: "day", rounding: "cent" });
    expect(pricingFor(null, null)).toEqual({ markup: null, rate: null, laborUnit: "hour", rounding: "cent" });
  });
});
