/**
 * Apertura senza rete (tappa 9b). Un service worker (`/sw.js`, costruito da `serviceWorkerSource`) salva sul
 * telefono i file dell'app e le schermate gia' aperte, cosi' l'app si apre anche in cantiere senza campo: i dati
 * arrivano dalla memoria del telefono (TanStack Query, questo modulo) e i vocali vanno in coda (modulo audio).
 *
 * Regole:
 * - file dell'app (`/_next/static`, icone): presi dal telefono se ci sono, hanno il nome che cambia a ogni versione;
 * - schermate dell'app (`/app/...`) e i loro dati di navigazione (RSC): sempre dalla rete, la copia sul telefono
 *   solo se la rete non risponde (o tarda troppo e la copia c'e');
 * - tutto il resto (`/api`, Supabase, Accedi, Abbonamento): solo rete, mai salvato.
 * All'uscita dall'account le schermate salvate si cancellano (`clearOfflinePages`).
 */

export const STATIC_CACHE = "dexsite-static-1";
export const PAGES_CACHE = "dexsite-pages-2";
/** Dopo quanto, con una rete lentissima, si mostra la copia sul telefono invece di aspettare. */
export const NETWORK_TIMEOUT_MS = 6000;

export type Strategy = { kind: "pass" } | { kind: "static" } | { kind: "page" | "data"; key: string };

/**
 * Come trattare una richiesta. Funzione pura e senza riferimenti esterni: il service worker la contiene come testo.
 * `rsc` e `prefetch` sono le intestazioni `RSC` e `Next-Router-Prefetch` (o `Next-Router-Segment-Prefetch`).
 */
export function strategyFor(
  method: string,
  href: string,
  origin: string,
  mode: string,
  rsc: string | null,
  prefetch: string | null,
): Strategy {
  if (method !== "GET") return { kind: "pass" };
  const url = new URL(href);
  if (url.origin !== origin) return { kind: "pass" };
  const path = url.pathname;
  // Elenco scritto qui dentro: la funzione deve funzionare anche copiata da sola nel service worker.
  const staticFiles = ["/icon", "/apple-icon", "/favicon.ico", "/manifest.webmanifest"];
  if (path.startsWith("/_next/static/") || staticFiles.includes(path)) return { kind: "static" };
  const inApp = path === "/app" || path.startsWith("/app/");
  // L'Abbonamento parla con Stripe dal server: una copia vecchia direbbe cose false.
  if (!inApp || path.startsWith("/app/tu/abbonamento")) return { kind: "pass" };
  const clean = path.replace(/\/+$/, "") || "/app";
  // I pre-caricamenti sono pezzi di schermata: salvati e rimostrati senza rete darebbero schermate a meta'.
  if (rsc === "1" && prefetch) return { kind: "pass" };
  if (rsc === "1") return { kind: "data", key: `/__dexsite/data${clean}` };
  if (mode === "navigate") return { kind: "page", key: `/__dexsite/page${clean}` };
  return { kind: "pass" };
}

/** Il testo di `/sw.js`. */
export function serviceWorkerSource(): string {
  return `// Dexsite: apertura senza rete. Generato da src/modules/memoria/offline.ts, non modificare qui.
const STATIC_CACHE = ${JSON.stringify(STATIC_CACHE)};
const PAGES_CACHE = ${JSON.stringify(PAGES_CACHE)};
const NETWORK_TIMEOUT_MS = ${NETWORK_TIMEOUT_MS};
const strategyFor = ${strategyFor.toString()};

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("dexsite-") && name !== STATIC_CACHE && name !== PAGES_CACHE) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const r = event.request;
  // Senza rete, l'indirizzo principale porta direttamente all'app.
  const url = new URL(r.url);
  if (r.mode === "navigate" && url.origin === self.location.origin && url.pathname === "/") {
    event.respondWith(fetch(r).catch(() => Response.redirect(self.location.origin + "/app", 302)));
    return;
  }
  const s = strategyFor(r.method, r.url, self.location.origin, r.mode, r.headers.get("RSC"), r.headers.get("Next-Router-Prefetch") || r.headers.get("Next-Router-Segment-Prefetch"));
  if (s.kind === "pass") return;
  if (s.kind === "static") return event.respondWith(cacheFirst(r));
  event.respondWith(networkFirst(event, r, s.key));
});

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === "basic") await cache.put(request, res.clone());
  return res;
}

async function networkFirst(event, request, key) {
  const cache = await caches.open(PAGES_CACHE);
  const network = fetch(request).then(async (res) => {
    if (res.ok && res.type === "basic" && !res.redirected) await cache.put(key, res.clone());
    return res;
  });
  // La copia aggiornata si salva anche se intanto e' stata mostrata quella vecchia.
  event.waitUntil(network.catch(() => undefined));
  const cached = await cache.match(key, { ignoreVary: true });
  if (!cached) return network;
  const slow = new Promise((resolve) => setTimeout(() => resolve(cached), NETWORK_TIMEOUT_MS));
  return Promise.race([network.catch(() => cached), slow]);
}
`;
}

/** All'uscita dall'account: le schermate salvate contengono dati di chi esce. I file dell'app restano. */
export async function clearOfflinePages(): Promise<void> {
  if (typeof caches === "undefined") return;
  for (const name of await caches.keys()) {
    if (name.startsWith("dexsite-pages")) await caches.delete(name);
  }
}
