import { describe, expect, it } from "vitest";
import { countUp, euro, phaseAt, sceneTotals, TIMELINE, wordsAt } from "./scene";

describe("scena della pagina di presentazione", () => {
  it("i conti del preventivo tornano", () => {
    expect(sceneTotals()).toEqual({ net: 510, vat: 112.2, total: 622.2 });
    expect(euro(622.2)).toBe("622,20 €");
  });

  it("i passi seguono la scena: Parli, Controlli, Invii", () => {
    expect(phaseAt(0)).toBe(0);
    expect(phaseAt(TIMELINE.rows[0])).toBe(1);
    expect(phaseAt(TIMELINE.sent)).toBe(2);
  });

  it("la trascrizione arriva mentre si parla e alla fine c'è tutta", () => {
    expect(wordsAt(0, 40)).toBe(0);
    expect(wordsAt((TIMELINE.recStart + TIMELINE.recEnd) / 2, 40)).toBe(20);
    expect(wordsAt(TIMELINE.recEnd, 40)).toBe(40);
  });

  it("il totale sale fino al valore vero e non lo supera", () => {
    expect(countUp(TIMELINE.total - 1, 622.2)).toBe(0);
    const mid = countUp(TIMELINE.total + TIMELINE.totalDuration / 2, 622.2);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(622.2);
    expect(countUp(TIMELINE.total + TIMELINE.totalDuration, 622.2)).toBe(622.2);
  });

  it("ogni momento cade dentro il giro", () => {
    const moments = [TIMELINE.recEnd, ...TIMELINE.rows, TIMELINE.task, TIMELINE.pdf, TIMELINE.send, TIMELINE.sent];
    expect(Math.max(...moments)).toBeLessThan(TIMELINE.loop);
    expect([...moments].sort((a, b) => a - b)).toEqual(moments);
  });
});
