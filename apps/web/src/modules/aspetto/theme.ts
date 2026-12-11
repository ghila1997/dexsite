/**
 * Aspetto dell'app: due temi fissi, Grafite (scuro, predefinito) e Chiaro "grafite di giorno".
 * L'accento e' sempre la menta del marchio. Tutti i colori dell'interfaccia nascono qui; il CSS usa solo le variabili.
 * Ogni colore di testo viene regolato finche' si legge sulle superfici del tema.
 */

export const THEME_BGS = ["grafite", "chiaro"] as const;
export type ThemeBg = (typeof THEME_BGS)[number];

export const DEFAULT_BG: ThemeBg = "grafite";

/** La menta del marchio: accento unico dell'app. */
export const MINT = "#2cc497";

type Surfaces = { bg: string; tile: string; hero: string; tile2: string; line: string; ink: string; ink2: string };

const GRAPHITE: Surfaces = { bg: "#0f1011", tile: "#1d1f21", hero: "#25282b", tile2: "#2c2f32", line: "#303336", ink: "#f4f5f5", ink2: "#9aa0a4" };

/**
 * Chiaro: fondo grigio chiaro e riquadri quasi bianchi (mai bianco puro sul fondo: abbaglia), testo grafite.
 * I pezzi "ancora" (barra in basso, barra del sopralluogo, riquadro in evidenza) restano grafite: si veda `anchor`.
 */
const LIGHT: Surfaces = { bg: "#e6e8e9", tile: "#f6f7f7", hero: "#ffffff", tile2: "#dfe2e3", line: "#d3d7d9", ink: "#0f1011", ink2: "#5a6066" };

export const BG_SETS: Record<ThemeBg, { name: string; dark: boolean; v: Surfaces }> = {
  grafite: { name: "Grafite", dark: true, v: GRAPHITE },
  chiaro: { name: "Chiaro", dark: false, v: LIGHT },
};

const WARN_BASE = "#ff6b52";
const OK_BASE = "#2cc497";
/** "Inviato": un blu, mai uguale al verde di "Accettato". */
const INFO_BASE = "#6f97ff";

/** Soglie di contrasto (WCAG): testo 4,5; pulsanti e altri elementi non testuali 3. */
export const MIN_TEXT = 4.5;
export const MIN_FILL = 3;

export function isThemeBg(v: unknown): v is ThemeBg {
  return typeof v === "string" && (THEME_BGS as readonly string[]).includes(v);
}

/** Fondo salvato. I vecchi fondi (Ardesia, Notte) e qualsiasi altra cosa tornano a Grafite. */
export function parseBg(v: unknown): ThemeBg {
  return isThemeBg(v) ? v : DEFAULT_BG;
}

/** L'altro tema: quello a cui porta il tasto sole/luna. */
export function otherBg(bg: ThemeBg): ThemeBg {
  return bg === "grafite" ? "chiaro" : "grafite";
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

/** Colori di testo e superfici calcolati per un insieme di superfici. */
function surfaceVars(v: Surfaces, dark: boolean): Record<string, string> {
  const textSurfaces = [v.bg, v.tile, v.hero, v.tile2];
  return {
    bg: v.bg,
    tile: v.tile,
    hero: v.hero,
    tile2: v.tile2,
    line: v.line,
    ink: fitTo(v.ink, textSurfaces, 7, dark),
    ink2: fitTo(v.ink2, textSurfaces, MIN_TEXT, dark),
    acc: fitTo(MINT, textSurfaces, MIN_TEXT, dark),
    warn: fitTo(WARN_BASE, textSurfaces, MIN_TEXT, dark),
    ok: fitTo(OK_BASE, textSurfaces, MIN_TEXT, dark),
    info: fitTo(INFO_BASE, textSurfaces, MIN_TEXT, dark),
  };
}

export type ResolvedTheme = {
  bg: ThemeBg;
  dark: boolean;
  vars: Record<string, string>;
  /** Colore della barra del browser/telefono. */
  themeColor: string;
};

/**
 * Le variabili di un tema. Oltre a quelle normali ci sono le `anc-*`: i colori dei pezzi "ancora"
 * (barra in basso, barra del sopralluogo, riquadro in evidenza). Nel Grafite sono uguali alle normali;
 * nel Chiaro sono quelle del Grafite, cosi' quei pezzi restano scuri con la menta viva sopra.
 */
export function resolveTheme(bgChoice: ThemeBg): ResolvedTheme {
  const bg = parseBg(bgChoice);
  const { dark, v } = BG_SETS[bg];
  const base = surfaceVars(v, dark);
  const anchor = surfaceVars(GRAPHITE, true);
  // Riquadro in evidenza: nel Grafite e' il suo `hero`; nel Chiaro e' un riquadro grafite.
  const ancHero = dark ? base.hero : anchor.tile;

  // Pulsante pieno: sempre la menta del marchio, con il testo grafite o nero (quello che si legge meglio).
  // Nel Chiaro la menta si stacca poco dal fondo (contrasto sotto 3): il pulsante si riconosce dalla scritta
  // scura e dal bordo; scelta dell'utente del 2026-12-11 per tenere il colore del marchio.
  const fill = MINT;
  const onAcc = dark ? "#000000" : GRAPHITE.bg;

  const vars: Record<string, string> = {
    ...base,
    "acc-fill": fill,
    "on-acc": onAcc,
    // Bordo scuro sotto il tasto del microfono (effetto tasto in rilievo).
    "acc-edge": mix(fill, "#000000", 0.42),
    backdrop: dark ? "rgb(0 0 0 / 0.6)" : "rgb(17 19 22 / 0.4)",
    "anc-hero": ancHero,
    "anc-tile": dark ? base.tile : anchor.tile,
    "anc-tile2": dark ? base.tile2 : anchor.tile2,
    "anc-line": dark ? base.line : anchor.line,
    "anc-ink": dark ? base.ink : anchor.ink,
    "anc-ink2": dark ? base.ink2 : anchor.ink2,
    "anc-acc": dark ? base.acc : anchor.acc,
    "anc-warn": dark ? base.warn : anchor.warn,
    "anc-ok": dark ? base.ok : anchor.ok,
    "anc-info": dark ? base.info : anchor.info,
  };

  return { bg, dark, vars, themeColor: v.bg };
}


/**
 * Stile delle icone di sistema (orologio, batteria, tasti) per un fondo dato: "LIGHT" = icone scure su fondo chiaro,
 * "DARK" = icone chiare su fondo scuro. Sono i nomi che usa l'app nativa (Capacitor).
 */
export function systemBarsStyle(hex: string): "LIGHT" | "DARK" {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return "DARK";
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => parseInt(x, 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5 ? "LIGHT" : "DARK";
}

/** Le variabili come testo CSS, pronte per `:root { ... }`. Solo valori calcolati qui: niente testo dell'utente. */
export function themeCss(t: ResolvedTheme): string {
  const decl = Object.entries(t.vars)
    .map(([k, val]) => `--${k}:${val}`)
    .join(";");
  return `${decl};color-scheme:${t.dark ? "dark" : "light"}`;
}

export const DEFAULT_THEME = resolveTheme(DEFAULT_BG);

/**
 * Colori del marchio Dexsite (2026-12-10). Fissi: il logo non segue il tema scelto dall'artigiano.
 * Il pallino e' sempre menta; la menta scura e' quella che si legge sul bianco (PDF, carta).
 */
export const BRAND_COLORS = {
  mint: "#2cc497",
  mintDark: "#13805f",
  graphite: "#0f1011",
  chalk: "#f4f5f5",
} as const;

/** PDF del preventivo: bianco e neutro, non segue il tema dell'app. Inchiostro caldo quasi nero, grigi tenui per etichette e righe (bozza A, 2026-12-08). */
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
