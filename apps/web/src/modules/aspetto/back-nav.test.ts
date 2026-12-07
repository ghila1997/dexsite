import { describe, expect, it } from "vitest";
import { canGoBack, nextStack, parseStack } from "./back-nav";

const walk = (paths: string[]) => paths.reduce<string[]>((s, p) => nextStack(s, p), []);

describe("nextStack / canGoBack", () => {
  it("Home → sopralluogo: Indietro torna in Home, non al cliente", () => {
    const s = walk(["/app", "/app/sopralluoghi/1"]);
    expect(canGoBack(s)).toBe(true);
  });
  it("sopralluogo aperto da solo (link, icona): niente pagina prima, si va alla pagina sopra", () => {
    expect(canGoBack(walk(["/app/sopralluoghi/1"]))).toBe(false);
  });
  it("tornare alla penultima pagina conta come indietro", () => {
    expect(walk(["/app", "/app/tu", "/app/tu/prezzi", "/app/tu"])).toEqual(["/app", "/app/tu"]);
    expect(walk(["/app", "/app/tu", "/app"])).toEqual(["/app"]);
    expect(canGoBack(walk(["/app", "/app/tu", "/app"]))).toBe(false);
  });
  it("ricaricare la stessa pagina non aggiunge niente", () => {
    expect(walk(["/app", "/app/clienti/1", "/app/clienti/1"])).toEqual(["/app", "/app/clienti/1"]);
  });
  it("tiene al massimo 50 pagine", () => {
    expect(walk(Array.from({ length: 80 }, (_, i) => `/app/p${i}`))).toHaveLength(50);
  });
  it("parseStack: dati rotti -> vuoto", () => {
    expect(parseStack(null)).toEqual([]);
    expect(parseStack("{")).toEqual([]);
    expect(parseStack('{"a":1}')).toEqual([]);
    expect(parseStack('["/app", 3]')).toEqual(["/app"]);
  });
});
