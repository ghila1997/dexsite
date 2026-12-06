import { describe, expect, it } from "vitest";
import {
  ACCENT_SETS,
  BG_SETS,
  MIN_FILL,
  MIN_TEXT,
  THEME_ACCENTS,
  THEME_BGS,
  contrast,
  parseAccent,
  parseBg,
  resolveTheme,
  themeCss,
} from "./theme";

const HARD = ["#1a237e", "#f5c400", "#c2185b", "#ffffff", "#000000", "#777777", "#ffff00", "#0a0c0f"];

function checkReadable(bg: (typeof THEME_BGS)[number], accent: string) {
  const { vars } = resolveTheme({ bg, accent });
  const s = BG_SETS[bg].v;
  const surfaces = [s.bg, s.tile, s.hero, s.tile2];
  for (const surface of surfaces) {
    expect(contrast(vars.acc, surface), `accento testo su ${surface}`).toBeGreaterThanOrEqual(MIN_TEXT);
    expect(contrast(vars.ink, surface), `testo su ${surface}`).toBeGreaterThanOrEqual(MIN_TEXT);
    expect(contrast(vars.ink2, surface), `testo secondario su ${surface}`).toBeGreaterThanOrEqual(MIN_TEXT);
    expect(contrast(vars.warn, surface), `avviso su ${surface}`).toBeGreaterThanOrEqual(MIN_TEXT);
    expect(contrast(vars.ok, surface), `ok su ${surface}`).toBeGreaterThanOrEqual(MIN_TEXT);
  }
  for (const surface of [s.bg, s.tile, s.hero]) {
    expect(contrast(vars["acc-fill"], surface), `pulsante su ${surface}`).toBeGreaterThanOrEqual(MIN_FILL);
  }
  expect(contrast(vars["on-acc"], vars["acc-fill"]), "testo sul pulsante").toBeGreaterThanOrEqual(MIN_TEXT);
}

describe("resolveTheme: tutto si legge", () => {
  for (const bg of THEME_BGS) {
    for (const accent of THEME_ACCENTS) {
      it(`${bg} + ${accent}`, () => checkReadable(bg, accent));
    }
    for (const hex of HARD) {
      it(`${bg} + colore libero ${hex}`, () => checkReadable(bg, hex));
    }
  }
});

describe("resolveTheme", () => {
  it("un accento pronto non risulta mai 'regolato'", () => {
    expect(resolveTheme({ bg: "chiaro", accent: "giallo" }).adjusted).toBe(false);
  });

  it("un colore libero che non si legge viene regolato e lo dice", () => {
    const t = resolveTheme({ bg: "ardesia", accent: "#1a237e" });
    expect(t.adjusted).toBe(true);
    expect(t.vars["acc-fill"]).not.toBe("#1a237e");
  });

  it("un colore libero che si legge resta com'e'", () => {
    const t = resolveTheme({ bg: "grafite", accent: ACCENT_SETS.menta.base });
    expect(t.adjusted).toBe(false);
    expect(t.vars["acc-fill"]).toBe(ACCENT_SETS.menta.base);
  });

  it("il foglio del preventivo e' sempre bianco", () => {
    for (const bg of THEME_BGS) expect(resolveTheme({ bg, accent: "lilla" }).vars.paper).toBe("#ffffff");
  });

  it("dichiara lo schema chiaro o scuro per i controlli del telefono", () => {
    expect(themeCss(resolveTheme({ bg: "chiaro", accent: "menta" }))).toContain("color-scheme:light");
    expect(themeCss(resolveTheme({ bg: "notte", accent: "menta" }))).toContain("color-scheme:dark");
  });
});

describe("valori salvati non validi", () => {
  const evil = [
    "red;}body{display:none",
    "#12345g",
    "#fff",
    "#1234567",
    "expression(alert(1))",
    "</style><script>alert(1)</script>",
    "#abcdef;--x:1",
    null,
    undefined,
    42,
  ];

  it.each(evil)("accento %s torna al predefinito", (v) => {
    expect(parseAccent(v)).toBe("menta");
  });

  it("un #RRGGBB maiuscolo si accetta in minuscolo", () => {
    expect(parseAccent("#C2185B")).toBe("#c2185b");
  });

  it.each(["rosso", "", null, "grafite;"])("fondo %s torna a grafite", (v) => {
    expect(parseBg(v)).toBe("grafite");
  });

  it("il CSS generato non contiene mai il testo salvato se non e' valido", () => {
    for (const v of evil) {
      const css = themeCss(resolveTheme({ bg: "grafite", accent: v as string }));
      expect(css).not.toMatch(/[<>{}]/);
      expect(css).not.toContain("display:none");
    }
  });
});
