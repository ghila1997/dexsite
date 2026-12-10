import { describe, expect, it } from "vitest";
import { addError, addPage, EMPTY_TRAIL, MAX_ERRORS, MAX_PAGES, pageName, parseTrail, trailLine } from "./trail";

const t0 = new Date("2026-12-10T10:00:00Z");

describe("percorso delle schermate", () => {
  it("tiene solo le ultime 10", () => {
    let t = EMPTY_TRAIL;
    for (let i = 0; i < 15; i++) t = addPage(t, `/app/clienti/${i}`, t0);
    expect(t.pages).toHaveLength(MAX_PAGES);
    expect(t.pages[0].path).toBe("/app/clienti/5");
  });

  it("la stessa schermata di fila conta una volta, con l'ora nuova", () => {
    const later = new Date("2026-12-10T10:05:00Z");
    const t = addPage(addPage(EMPTY_TRAIL, "/app", t0), "/app", later);
    expect(t.pages).toEqual([{ path: "/app", at: later.toISOString() }]);
  });

  it("tiene solo gli ultimi 5 errori, con messaggi accorciati", () => {
    let t = EMPTY_TRAIL;
    for (let i = 0; i < 8; i++) t = addError(t, "script", `e${i}`, t0);
    expect(t.errors).toHaveLength(MAX_ERRORS);
    expect(t.errors[0].message).toBe("e3");
    expect(addError(EMPTY_TRAIL, "script", "x".repeat(500), t0).errors[0].message).toHaveLength(300);
    expect(addError(EMPTY_TRAIL, "promise", "  ", t0).errors[0].message).toBe("Errore senza messaggio");
  });

  it("un percorso salvato rovinato diventa vuoto", () => {
    expect(parseTrail(null)).toEqual(EMPTY_TRAIL);
    expect(parseTrail("{non json")).toEqual(EMPTY_TRAIL);
    expect(parseTrail(JSON.stringify({ pages: [{ path: 3 }], errors: [{ source: "boh", message: "x", at: "y" }] }))).toEqual(EMPTY_TRAIL);
  });

  it("nomi leggibili delle schermate", () => {
    expect(pageName("/app")).toBe("Home");
    expect(pageName("/app/sopralluoghi/abc?tab=voci")).toBe("Sopralluogo");
    expect(pageName("/app/clienti/nuovo")).toBe("Nuovo cliente");
    expect(pageName("/app/tu/abbonamento/piano")).toBe("Abbonamento");
    expect(pageName("/strana")).toBe("/strana");
    expect(trailLine([{ path: "/app", at: "" }, { path: "/app/sopralluoghi/1", at: "" }])).toBe("Home › Sopralluogo");
  });
});
