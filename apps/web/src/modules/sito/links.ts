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

/** La prova gratuita, come in billing.trial_ends_at. I prezzi la pagina non li mostra: si vedono nell'app (scelta del 2026-12-11). */
export const PRICING = { trialDays: 30 } as const;

export const CONTACT_EMAIL = "info@dexsite.it";
