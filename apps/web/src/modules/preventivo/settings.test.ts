import { describe, expect, it } from "vitest";
import { rowToSettings, toVatRate } from "./settings";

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
    });
  });
  it("valori inattesi -> predefiniti", () => {
    const s = rowToSettings({ ...row, group_mode: "boh", vat_rate: 15, group_settings: "x" });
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
