/**
 * Le pagine viste in questa scheda del browser, per sapere se "Indietro" ha una pagina dell'app
 * a cui tornare. La cronologia vera resta quella del browser: questa serve solo a decidere tra
 * "torna dove ero" e "vai alla pagina sopra" (quando la pagina si è aperta da un link o dall'icona).
 */
export const NAV_KEY = "cantiere:nav";
const MAX = 50;

/** Aggiorna l'elenco quando cambia pagina. Tornare alla penultima vale come "indietro". */
export function nextStack(stack: readonly string[], path: string): string[] {
  if (stack[stack.length - 1] === path) return [...stack];
  if (stack[stack.length - 2] === path) return stack.slice(0, -1);
  return [...stack, path].slice(-MAX);
}

/** C'è una pagina dell'app prima di questa? */
export function canGoBack(stack: readonly string[]): boolean {
  return stack.length >= 2;
}

export function parseStack(raw: string | null): string[] {
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(-MAX) : [];
  } catch {
    return [];
  }
}
