import { DEFAULT_THEME, themeCss } from "@/modules/aspetto/theme";

/**
 * L'aspetto predefinito (Grafite) fisso sulle pagine del sito, anche se su questo telefono l'app ne usa un altro:
 * lo script d'avvio dell'app applica l'ultimo aspetto scelto, qui vince questo.
 */
export function lockedTheme(selector: string): string {
  return `:root:has(${selector}){${themeCss(DEFAULT_THEME)
    .split(";")
    .map((d) => `${d} !important`)
    .join(";")}}`;
}
