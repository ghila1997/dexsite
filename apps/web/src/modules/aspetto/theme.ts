/**
 * Aspetto dell'app: fondo (solo tra quelli pronti) e accento (pronto o libero).
 * Tutti i colori dell'interfaccia nascono qui; il CSS usa solo le variabili.
 * Ogni colore di testo e di pulsante viene regolato finche' si legge sul fondo scelto.
 */

export const THEME_BGS = ["grafite", "ardesia", "notte", "chiaro"] as const;
export type ThemeBg = (typeof THEME_BGS)[number];

export const THEME_ACCENTS = ["menta", "arancio", "ciano", "blu", "giallo", "lilla"] as const;
export type ThemeAccentKey = (typeof THEME_ACCENTS)[number];

export const DEFAULT_BG: ThemeBg = "grafite";
export const DEFAULT_ACCENT: ThemeAccentKey = "menta";

type Surfaces = { bg: string; tile: string; hero: string; tile2: string; line: string; ink: string; ink2: string };

export const BG_SETS: Record<ThemeBg, { name: string; dark: boolean; v: Surfaces }> = {
  grafite: { name: "Grafite", dark: true, v: { bg: "#0f1011", tile: "#1d1f21", hero: "#25282b", tile2: "#2c2f32", line: "#303336", ink: "#f4f5f5", ink2: "#9aa0a4" } },
  ardesia: { name: "Ardesia", dark: true, v: { bg: "#0a0c0f", tile: "#1a1d21", hero: "#343a42", tile2: "#2a2f36", line: "#2c3138", ink: "#ffffff", ink2: "#a3a9b1" } },
  notte: { name: "Notte", dark: true, v: { bg: "#24272c", tile: "#2e3238", hero: "#353a41", tile2: "#3a3f46", line: "#3d424a", ink: "#f2f4f6", ink2: "#a0a8b2" } },
  chiaro: { name: "Chiaro", dark: false, v: { bg: "#e7e9ec", tile: "#ffffff", hero: "#ffffff", tile2: "#eef0f2", line: "#d9dce0", ink: "#111316", ink2: "#5b6168" } },
};

export const ACCENT_SETS: Record<ThemeAccentKey, { name: string; base: string }> = {
  menta: { name: "Menta", base: "#2cc497" },
  arancio: { name: "Arancio", base: "#ff9f1c" },
  ciano: { name: "Ciano", base: "#1bb8f7" },
  blu: { name: "Blu", base: "#4c7dff" },
  giallo: { name: "Giallo", base: "#f5c400" },
  lilla: { name: "Lilla", base: "#9b87f5" },
};


const WARN_BASE = "#ff6b52";
const OK_BASE = "#2cc497";
/** "Inviato": un blu, mai uguale al verde di "Accettato" qualunque accento si scelga. */
const INFO_BASE = "#6f97ff";

/** Soglie di contrasto (WCAG): testo 4,5; pulsanti e altri elementi non testuali 3. */
export const MIN_TEXT = 4.5;
export const MIN_FILL = 3;

const HEX = /^#[0-9a-f]{6}$/;

export function isThemeBg(v: unknown): v is ThemeBg {
  return typeof v === "string" && (THEME_BGS as readonly string[]).includes(v);
}

export function isAccentKey(v: unknown): v is ThemeAccentKey {
  return typeof v === "string" && (THEME_ACCENTS as readonly string[]).includes(v);
}

/** Un colore libero valido: solo #rrggbb. Restituisce la forma minuscola o null. */
export function parseHex(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim().toLowerCase();
  return HEX.test(s) ? s : null;
}

/** Accento salvato: un nome pronto oppure un #rrggbb. Qualsiasi altra cosa torna al predefinito. */
export function parseAccent(v: unknown): ThemeAccentKey | string {
  if (isAccentKey(v)) return v;
  return parseHex(v) ?? DEFAULT_ACCENT;
}

export function parseBg(v: unknown): ThemeBg {
  return isThemeBg(v) ? v : DEFAULT_BG;
}

// ===== Contrasto =====

const toRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (c: number[]) =>
  "#" + c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("");

export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((x) => {
    const v = x / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function mix(a: string, b: string, t: number): string {
  const x = toRgb(a);
  const y = toRgb(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
}

/**
 * Schiarisce (fondo scuro) o scurisce (fondo chiaro) un colore finche' il contrasto con tutte
 * le superfici arriva a `min`. Il tono resta riconoscibile; all'estremo diventa bianco o nero.
 */
export function fitTo(color: string, surfaces: string[], min: number, dark: boolean): string {
  const target = dark ? "#ffffff" : "#000000";
  const worst = (c: string) => Math.min(...surfaces.map((s) => contrast(c, s)));
  if (worst(color) >= min) return color;
  for (let t = 0.04; t < 1; t += 0.04) {
    const c = mix(color, target, t);
    if (worst(c) >= min) return c;
  }
  return target;
}

export type ThemeChoice = { bg: ThemeBg; accent: ThemeAccentKey | string };

export type ResolvedTheme = {
  dark: boolean;
  vars: Record<string, string>;
  /** Il colore libero e' stato regolato per leggersi su questo fondo. */
  adjusted: boolean;
  /** Colore della barra del browser/telefono. */
  themeColor: string;
};

export function resolveTheme(choice: ThemeChoice): ResolvedTheme {
  const bgSet = BG_SETS[parseBg(choice.bg)];
  const v = bgSet.v;
  const dark = bgSet.dark;
  const accent = parseAccent(choice.accent);
  const base = isAccentKey(accent) ? ACCENT_SETS[accent].base : accent;

  const textSurfaces = [v.bg, v.tile, v.hero, v.tile2];
  // Il pulsante pieno sta su fondo, riquadri e riquadro in evidenza.
  const fill = fitTo(base, [v.bg, v.tile, v.hero], MIN_FILL, dark);
  const text = fitTo(base, textSurfaces, MIN_TEXT, dark);
  const onAcc = contrast(fill, "#ffffff") >= contrast(fill, "#000000") ? "#ffffff" : "#000000";

  const vars: Record<string, string> = {
    bg: v.bg,
    tile: v.tile,
    hero: v.hero,
    tile2: v.tile2,
    line: v.line,
    ink: fitTo(v.ink, textSurfaces, 7, dark),
    ink2: fitTo(v.ink2, textSurfaces, MIN_TEXT, dark),
    acc: text,
    "acc-fill": fill,
    "on-acc": onAcc,
    // Bordo scuro sotto il tasto del microfono (effetto tasto in rilievo).
    "acc-edge": mix(fill, "#000000", 0.42),
    warn: fitTo(WARN_BASE, textSurfaces, MIN_TEXT, dark),
    ok: fitTo(OK_BASE, textSurfaces, MIN_TEXT, dark),
    info: fitTo(INFO_BASE, textSurfaces, MIN_TEXT, dark),
    backdrop: dark ? "rgb(0 0 0 / 0.6)" : "rgb(17 19 22 / 0.4)",
  };

  return {
    dark,
    vars,
    adjusted: !isAccentKey(accent) && (fill !== base || text !== base),
    themeColor: v.bg,
  };
}

/** Le variabili come testo CSS, pronte per `:root { ... }`. Solo valori calcolati qui: niente testo dell'utente. */
export function themeCss(t: ResolvedTheme): string {
  const decl = Object.entries(t.vars)
    .map(([k, val]) => `--${k}:${val}`)
    .join(";");
  return `${decl};color-scheme:${t.dark ? "dark" : "light"}`;
}

export const DEFAULT_THEME = resolveTheme({ bg: DEFAULT_BG, accent: DEFAULT_ACCENT });

/** Colori del PDF per il cliente: bianco e neutro, non seguono l'aspetto scelto nell'app. */
/** PDF del preventivo: inchiostro caldo quasi nero, grigi tenui per etichette e righe (bozza A, 2026-12-08). */
/**
 * Colori del marchio Dexsite (2026-12-10). Fissi: il logo non segue fondo e accento scelti dall'artigiano.
 * Il pallino e' sempre menta; la menta scura e' quella che si legge sul bianco (PDF, carta).
 */
export const BRAND_COLORS = {
  mint: "#2cc497",
  mintDark: "#13805f",
  graphite: "#0f1011",
  chalk: "#f4f5f5",
} as const;

export const PDF_COLORS = {
  brand: BRAND_COLORS.mintDark,
  ink: "#1c1b19",
  body: "#3d3a35",
  soft: "#77736b",
  faint: "#a19c92",
  rule: "#d8d4cc",
  line: "#ece8e1",
  // Fondo del riquadro con l'oggetto, in cima al PDF.
  tint: "#f6f4f0",
} as const;
