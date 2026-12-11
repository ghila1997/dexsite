import { APP_ORIGIN, SITE_URL } from "./links";

const SITE_HOSTS = new Set(["dexsite.it", "www.dexsite.it"]);

/** Pagine e file che vivono anche sul dominio del sito; tutto il resto e' l'app. */
const SITE_PAGES = new Set(["/privacy", "/condizioni", "/supporto", "/robots.txt", "/sitemap.xml"]);

export type SiteRoute = { rewrite: string } | { redirect: string } | null;

/**
 * dexsite.it e' la pagina di presentazione, app.dexsite.it e' l'app (stesso progetto Next).
 * Sul dominio del sito: "/" mostra /sito; le pagine dell'app vanno su app.dexsite.it con la stessa pagina,
 * cosi' l'accesso resta su un indirizzo solo. Su ogni altro indirizzo non cambia nulla (null).
 */
export function siteRoute(host: string, pathname: string, search: string): SiteRoute {
  const name = host.toLowerCase().split(":")[0];
  if (!SITE_HOSTS.has(name)) return null;
  if (pathname === "/") return { rewrite: "/sito" };
  if (pathname === "/sito") return { redirect: `${SITE_URL}/` };
  if (pathname.startsWith("/sito/") || SITE_PAGES.has(pathname)) return null;
  return { redirect: `${APP_ORIGIN}${pathname}${search}` };
}

/**
 * Per i motori di ricerca conta solo dexsite.it: su ogni altro indirizzo (app.dexsite.it, anteprime) le pagine
 * dicono "non indicizzare". Cosi' su Google esce la presentazione e mai una copia dall'indirizzo dell'app.
 */
export function robotsTag(host: string): string | null {
  return SITE_HOSTS.has(host.toLowerCase().split(":")[0]) ? null : "noindex";
}
