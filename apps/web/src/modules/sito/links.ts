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

/**
 * Quali app sono gia' scaricabili da tutti. Finche' uno store e' spento la pagina non ne mostra il badge e
 * "Prova gratis" da quel telefono porta alla registrazione nel browser. Al lancio: true (e l'id vero sopra).
 */
export const STORES_LIVE: { appStore: boolean; googlePlay: boolean } = { appStore: false, googlePlay: false };

/** I link agli store accesi; null per quelli non ancora pubblicati. */
export const LIVE_STORE_LINKS: { appStore: string | null; googlePlay: string | null } = {
  appStore: STORES_LIVE.appStore ? STORE_LINKS.appStore : null,
  googlePlay: STORES_LIVE.googlePlay ? STORE_LINKS.googlePlay : null,
};

/** I badge ufficiali degli store, in italiano, dai server di Apple e Google (le loro regole: mai ridisegnarli). */
export const STORE_BADGES = {
  appStore: "https://toolbox.marketingtools.apple.com/api/badges/download-on-the-app-store/black/it-it?size=250x83",
  googlePlay: "https://play.google.com/intl/it/badges/static/images/badges/it_badge_web_generic.png",
} as const;

/**
 * Cosa offre oggi la pagina (frasi in offer.ts): "prova" finche' gli abbonamenti sono spenti nell'app,
 * "abbonamento" quando si accendono (tappa 11, insieme a BILLING_ENABLED).
 */
export const OFFER: "prova" | "abbonamento" = "prova";

/** La prova gratuita, come in billing.trial_ends_at. I prezzi la pagina non li mostra: si vedono nell'app (scelta del 2026-12-11). */
export const PRICING = { trialDays: 30 } as const;

export const CONTACT_EMAIL = "info@dexsite.it";
