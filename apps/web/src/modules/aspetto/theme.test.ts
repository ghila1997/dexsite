import { describe, expect, it } from "vitest";
import {
  BG_SETS,
  DEFAULT_THEME,
  MINT,
  MIN_FILL,
  MIN_TEXT,
  THEME_BGS,
  contrast,
  otherBg,
  parseBg,
  resolveTheme,
  systemBarsStyle,
  themeCss,
} from "./theme";

const TEXT_KEYS = ["ink", "ink2", "acc", "warn", "ok", "info"] as const;

describe("resolveTheme: tutto si legge", () => {
  for (const bg of THEME_BGS) {
    it(`${bg}: testi su fondo e riquadri`, () => {
      const { vars } = resolveTheme(bg);
      const s = BG_SETS[bg].v;
      for (const surface of [s.bg, s.tile, s.hero, s.tile2]) {
        for (const k of TEXT_KEYS) {
          expect(contrast(vars[k], surface), `${k} su ${surface}`).toBeGreaterThanOrEqual(MIN_TEXT);
        }
      }
    });

    it(`${bg}: testi sui pezzi ancora (barre e riquadro in evidenza)`, () => {
      const { vars } = resolveTheme(bg);
      for (const surface of [vars["anc-hero"], vars["anc-tile"], vars["anc-tile2"]]) {
        for (const k of TEXT_KEYS) {
          expect(contrast(vars[`anc-${k}`], surface), `anc-${k} su ${surface}`).toBeGreaterThanOrEqual(MIN_TEXT);
        }
      }
    });

    it(`${bg}: scritta sul pulsante menta`, () => {
      const { vars } = resolveTheme(bg);
      expect(vars["acc-fill"]).toBe(MINT);
      expect(contrast(vars["on-acc"], vars["acc-fill"])).toBeGreaterThanOrEqual(MIN_TEXT);
    });
  }

  it("Grafite: il pulsante menta si stacca dal fondo e dai riquadri", () => {
    const { vars } = resolveTheme("grafite");
    const s = BG_SETS.grafite.v;
    for (const surface of [s.bg, s.tile, s.hero]) {
      expect(contrast(vars["acc-fill"], surface)).toBeGreaterThanOrEqual(MIN_FILL);
    }
  });

  it("Chiaro: il pulsante menta si stacca dai pezzi grafite (eccezione voluta sul fondo chiaro)", () => {
    const { vars } = resolveTheme("chiaro");
    expect(contrast(vars["acc-fill"], vars["anc-tile"])).toBeGreaterThanOrEqual(MIN_FILL);
    expect(contrast(vars["acc-fill"], vars["anc-hero"])).toBeGreaterThanOrEqual(MIN_FILL);
  });
});

describe("resolveTheme", () => {
  it("Grafite: i pezzi ancora sono uguali al resto", () => {
    const { vars } = resolveTheme("grafite");
    expect(vars["anc-tile"]).toBe(vars.tile);
    expect(vars["anc-hero"]).toBe(vars.hero);
    expect(vars["anc-ink"]).toBe(vars.ink);
    expect(vars["anc-acc"]).toBe(vars.acc);
  });

  it("Chiaro: i pezzi ancora sono grafite", () => {
    const { vars } = resolveTheme("chiaro");
    const g = resolveTheme("grafite").vars;
    expect(vars["anc-tile"]).toBe(g.tile);
    expect(vars["anc-ink"]).toBe(g.ink);
    expect(vars["anc-acc"]).toBe(MINT);
  });

  it("schema di colore giusto per il browser", () => {
    expect(themeCss(resolveTheme("chiaro"))).toContain("color-scheme:light");
    expect(themeCss(resolveTheme("grafite"))).toContain("color-scheme:dark");
  });

  it("predefinito: Grafite", () => {
    expect(DEFAULT_THEME.bg).toBe("grafite");
  });

  it("il tasto sole/luna porta all'altro tema", () => {
    expect(otherBg("grafite")).toBe("chiaro");
    expect(otherBg("chiaro")).toBe("grafite");
  });
});

describe("valori salvati non validi", () => {
  it("fondi vecchi o strani tornano a Grafite", () => {
    for (const v of ["ardesia", "notte", "rosa", "", null, undefined, 3, "grafite;}", "CHIARO"]) {
      expect(parseBg(v)).toBe("grafite");
    }
    expect(parseBg("chiaro")).toBe("chiaro");
  });

  it("un valore strano passato a resolveTheme non entra nel CSS", () => {
    const css = themeCss(resolveTheme("red;}body{display:none" as never));
    expect(css).toBe(themeCss(DEFAULT_THEME));
  });
});

describe("systemBarsStyle: icone di sistema leggibili sul fondo scelto", () => {
  it("Grafite: icone chiare; Chiaro: icone scure", () => {
    expect(systemBarsStyle(resolveTheme("grafite").themeColor)).toBe("DARK");
    expect(systemBarsStyle(resolveTheme("chiaro").themeColor)).toBe("LIGHT");
  });

  it("un valore non valido ricade sulle icone chiare", () => {
    expect(systemBarsStyle("rosso")).toBe("DARK");
  });
});
