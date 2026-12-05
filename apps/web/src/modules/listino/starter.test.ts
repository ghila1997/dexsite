import { describe, expect, it } from "vitest";
import { normalizeName } from "./synonyms";
import { STARTER_TRADES, starterEntriesFor } from "./starter";

describe("elenchi tipo", () => {
  it("ogni mestiere ha voci con nomi unici e senza prezzo", () => {
    for (const trade of STARTER_TRADES) {
      const names = trade.entries.map((e) => normalizeName(e.name));
      expect(new Set(names).size).toBe(names.length);
      expect(trade.entries.length).toBeGreaterThanOrEqual(10);
      for (const e of trade.entries) expect(e).not.toHaveProperty("price");
    }
  });
  it("i sinonimi non ripetono il nome e non si sovrappongono tra voci dello stesso mestiere", () => {
    for (const trade of STARTER_TRADES) {
      const seen = new Set(trade.entries.map((e) => normalizeName(e.name)));
      for (const e of trade.entries) {
        for (const s of e.synonyms) {
          expect(seen.has(normalizeName(s))).toBe(false);
          seen.add(normalizeName(s));
        }
      }
    }
  });
  it("non propone voci gia' presenti nel listino", () => {
    const trade = STARTER_TRADES[0];
    const first = trade.entries[0].name;
    const proposed = starterEntriesFor(trade.id, [first.toUpperCase()]);
    expect(proposed.find((e) => normalizeName(e.name) === normalizeName(first))).toBeUndefined();
    expect(proposed.length).toBe(trade.entries.length - 1);
  });
  it("mestiere sconosciuto: nessuna voce", () => {
    expect(starterEntriesFor("astronauta", [])).toEqual([]);
  });
});
