/** Da dove si guarda la pagina: iPhone/iPad, Android o computer. Decide dove porta "Prova gratis". */
export type Platform = "ios" | "android" | "desktop";

/**
 * Dal nome del browser. Gli iPad recenti si presentano come un Mac: li riconosce il tocco (un Mac non ne ha).
 * Nel dubbio "desktop": la registrazione nel browser funziona ovunque.
 */
export function platformOf(userAgent: string, maxTouchPoints = 0): Platform {
  if (/Android/i.test(userAgent)) return "android";
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return "ios";
  return "desktop";
}

/**
 * Dove porta "Prova gratis": lo store del telefono, o la registrazione nel browser dal computer.
 * Uno store non ancora pubblicato (null) porta anche lui alla registrazione nel browser.
 */
export function trialHref(
  platform: Platform,
  links: { appStore: string | null; googlePlay: string | null; signup: string },
): string {
  if (platform === "ios" && links.appStore) return links.appStore;
  if (platform === "android" && links.googlePlay) return links.googlePlay;
  return links.signup;
}
