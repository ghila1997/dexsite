import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "./types";
import { rowToSettings, settingsFor, toVatRate } from "./settings";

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
      hourlyRate: 40,
      dailyRate: 250,
      rounding: "ten_cents",
    });
  });
  it("valori inattesi -> predefiniti", () => {
    const s = rowToSettings({ ...row, group_mode: "boh", vat_rate: 15, group_settings: "x", price_rounding: "x" });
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

describe("settingsFor", () => {
  it("usa il preventivo se esiste, non il profilo", () => {
    expect(settingsFor(row, { hourly_rate: 35, daily_rate: 200 })).toEqual(rowToSettings(row));
  });
  it("senza preventivo: quelle con cui nascera' (tariffe e IVA del profilo, materiale al costo)", () => {
    expect(settingsFor(null, { hourly_rate: 35, daily_rate: 250, default_vat_rate: 10 })).toEqual({
      ...DEFAULT_SETTINGS,
      hourlyRate: 35,
      dailyRate: 250,
      vatRate: 10,
    });
    expect(settingsFor(null, null)).toEqual(DEFAULT_SETTINGS);
  });
});
