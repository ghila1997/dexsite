import { describe, expect, it } from "vitest";
import { THEME_BOOT_SCRIPT } from "./boot";
import { DEFAULT_THEME, resolveTheme, themeCss } from "./theme";

// Esegue lo script vero su un finto browser e guarda cosa applica.
function boot(stored: unknown): string | null {
  let applied: string | null = null;
  const document = {
    documentElement: { setAttribute: (_: string, v: string) => (applied = v) },
    querySelector: () => null,
  };
  const localStorage = { getItem: () => JSON.stringify(stored) };
  new Function("document", "localStorage", THEME_BOOT_SCRIPT)(document, localStorage);
  return applied;
}
const rule = { test: (css: string) => boot({ css, color: "#000000" }) === css };

describe("script di avvio dell'aspetto", () => {
  it("accetta il CSS generato dall'app", () => {
    expect(rule.test(themeCss(DEFAULT_THEME))).toBe(true);
    expect(rule.test(themeCss(resolveTheme({ bg: "chiaro", accent: "#c2185b" })))).toBe(true);
  });

  it("rifiuta testo che potrebbe uscire dallo stile", () => {
    for (const bad of ["--bg:#000}body{x", "--bg:url(javascript:x)\"", "<script>", "--a:'x'", "--bg:url(https://x.test/a)"]) {
      expect(rule.test(bad), bad).toBe(false);
    }
  });
});
