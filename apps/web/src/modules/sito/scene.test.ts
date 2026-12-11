import { describe, expect, it } from "vitest";
import { countUp, phaseAt, recSecondsAt, rowFacts, SCENE_ROWS, sceneTotals, SPOKEN_SECONDS, STILL, TIMELINE, wordsAt } from "./scene";

describe("scena della pagina di presentazione", () => {
  it("i conti del riepilogo tornano", () => {
    expect(sceneTotals()).toEqual({ taxable: 510, cost: 140, margin: 370, marginPct: 370 / 510 });
  });

  it("le righe sono scritte come nella scheda dell'app", () => {
    expect(rowFacts(SCENE_ROWS[0])).toBe("Manodopera + materiale · 20 m² × 12,00\u00a0€/m² · Bagno");
    expect(rowFacts(SCENE_ROWS[2])).toBe("Manodopera · Bagno");
  });

  it("i passi seguono la scena: Parli, Controlli, Invii", () => {
    expect(phaseAt(0)).toBe(0);
    expect(phaseAt(TIMELINE.rows[0])).toBe(1);
    expect(phaseAt(TIMELINE.sent)).toBe(2);
  });

  it("le parole e il timer arrivano mentre si parla e alla fine ci sono tutti", () => {
    expect(wordsAt(0, 40)).toBe(0);
    expect(wordsAt((TIMELINE.recStart + TIMELINE.tapStop) / 2, 40)).toBe(20);
    expect(wordsAt(TIMELINE.tapStop, 40)).toBe(40);
    expect(recSecondsAt(TIMELINE.recStart)).toBe(0);
    expect(recSecondsAt(TIMELINE.tapStop)).toBe(SPOKEN_SECONDS);
  });

  it("un numero sale fino al valore vero e non lo supera", () => {
    expect(countUp(99, 100, 900, 510)).toBe(0);
    const mid = countUp(550, 100, 900, 510);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(510);
    expect(countUp(1000, 100, 900, 510)).toBe(510);
  });

  it("ogni momento cade dentro il giro, in ordine, e la scena ferma mostra le righe pronte", () => {
    const moments = [
      TIMELINE.tapMic,
      TIMELINE.recStart,
      TIMELINE.tapStop,
      TIMELINE.recEnd,
      TIMELINE.extracting,
      ...TIMELINE.rows,
      TIMELINE.task,
      TIMELINE.tapSend,
      TIMELINE.sheet,
      TIMELINE.pdfReady,
      TIMELINE.tapShare,
      TIMELINE.sent,
    ];
    expect(Math.max(...moments)).toBeLessThan(TIMELINE.loop - TIMELINE.fade);
    expect([...moments].sort((a, b) => a - b)).toEqual(moments);
    expect(STILL).toBeGreaterThan(TIMELINE.task);
    expect(STILL).toBeLessThan(TIMELINE.tapSend);
  });
});
