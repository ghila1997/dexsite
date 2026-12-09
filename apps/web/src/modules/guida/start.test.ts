import { describe, expect, it } from "vitest";
import { showStart, startItems } from "./start";

const none = { hasInspection: false, businessName: null, vatNumber: null, hourlyRate: null, dailyRate: null, hasSentQuote: false };

describe("Per iniziare", () => {
  it("si spunta da solo", () => {
    const items = startItems({ ...none, hasInspection: true, businessName: "Rossi", vatNumber: "0123", dailyRate: 250 });
    expect(items.map((i) => i.done)).toEqual([true, true, true, false]);
  });

  it("il nome senza partita IVA non basta", () => {
    expect(startItems({ ...none, businessName: "Rossi" })[1].done).toBe(false);
  });

  it("si vede solo a guida finita, se non e' chiuso e c'e' ancora qualcosa da fare", () => {
    const todo = startItems(none);
    const all = startItems({ hasInspection: true, businessName: "R", vatNumber: "1", hourlyRate: 40, dailyRate: null, hasSentQuote: true });
    expect(showStart(true, false, todo)).toBe(true);
    expect(showStart(false, false, todo)).toBe(false);
    expect(showStart(true, true, todo)).toBe(false);
    expect(showStart(true, false, all)).toBe(false);
  });
});
