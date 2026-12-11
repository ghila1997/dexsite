/**
 * Indirizzi e numeri della pagina di presentazione: tutti qui, cosi' al lancio si cambia un punto solo.
 * I link all'app sono relativi: su dexsite.it il proxy li porta su app.dexsite.it (vedi host.ts),
 * nelle anteprime restano sull'anteprima e sul database di prova.
 */
export const SITE_URL = "https://dexsite.it";
export const APP_ORIGIN = "https://app.dexsite.it";

export const SIGNUP_PATH = "/registrati";
export const LOGIN_PATH = "/login";

/** Schede negli store. Quella Apple ha l'id vero solo dopo la pubblicazione: va messo qui al lancio. */
export const STORE_LINKS = {
  appStore: "https://apps.apple.com/it/app/dexsite/id0000000000",
  googlePlay: "https://play.google.com/store/apps/details?id=it.dexsite.app",
} as const;

/** Prezzi dal lancio (decisi il 2026-12-10, in forfettario: senza IVA). Prova come in billing.trial_ends_at. */
export const PRICING = { month: 29, year: 290, trialDays: 30 } as const;

export const CONTACT_EMAIL = "info@dexsite.it";
