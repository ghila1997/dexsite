export const THEME_STORAGE_KEY = "dexsite-theme";
/** Il nome di prima del rebrand: ancora letto, così chi ha già scelto il tema non lo perde. */
export const LEGACY_THEME_STORAGE_KEY = "cantiere-theme";

/**
 * Script eseguito prima del disegno della pagina: applica l'ultimo aspetto salvato sul telefono.
 * Accetta solo testo fatto di variabili CSS (lettere, cifre, #, :, ;, -, ., spazi, parentesi, /), mai url(...).
 */
export const THEME_BOOT_SCRIPT = `try{var t=JSON.parse(localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})||localStorage.getItem(${JSON.stringify(LEGACY_THEME_STORAGE_KEY)})||"null");if(t&&typeof t.css==="string"&&/^[-a-z0-9#:;.()\/ ]+$/i.test(t.css)&&!/url|expression/i.test(t.css)){document.documentElement.setAttribute("style",t.css);var m=document.querySelector('meta[name="theme-color"]');if(m&&/^#[0-9a-f]{6}$/.test(t.color))m.setAttribute("content",t.color)}}catch(e){}`;

export function clearStoredTheme() {
  try {
    localStorage.removeItem(THEME_STORAGE_KEY);
    localStorage.removeItem(LEGACY_THEME_STORAGE_KEY);
  } catch {
    // niente da fare
  }
}
