/**
 * "Da dove arrivi": le ultime schermate aperte e gli ultimi errori visti dall'app, allegati da soli a una segnalazione.
 * Funzioni pure (i dati li tiene `trail-store.ts` nella sessione del browser).
 */

export const MAX_PAGES = 10;
export const MAX_ERRORS = 5;

export type ErrorSource = "render" | "script" | "promise" | "request";
export type TrailPage = { path: string; at: string };
export type TrailError = { source: ErrorSource; message: string; at: string };
export type Trail = { pages: TrailPage[]; errors: TrailError[] };

export const EMPTY_TRAIL: Trail = { pages: [], errors: [] };

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/** Aggiunge la schermata in fondo; la stessa schermata due volte di fila conta una volta (aggiorna l'ora). */
export function addPage(trail: Trail, path: string, at: Date): Trail {
  const page = { path: cut(path, 300), at: at.toISOString() };
  const last = trail.pages[trail.pages.length - 1];
  const pages = last?.path === page.path ? [...trail.pages.slice(0, -1), page] : [...trail.pages, page];
  return { ...trail, pages: pages.slice(-MAX_PAGES) };
}

export function addError(trail: Trail, source: ErrorSource, message: string, at: Date): Trail {
  const error = { source, message: cut(message.trim() || "Errore senza messaggio", 300), at: at.toISOString() };
  return { ...trail, errors: [...trail.errors, error].slice(-MAX_ERRORS) };
}

const SOURCES: readonly ErrorSource[] = ["render", "script", "promise", "request"];

/** Legge il percorso salvato; qualunque cosa strana diventa un percorso vuoto. */
export function parseTrail(raw: string | null): Trail {
  if (!raw) return EMPTY_TRAIL;
  try {
    const v = JSON.parse(raw) as Partial<Trail>;
    const pages = Array.isArray(v.pages)
      ? v.pages.filter((p): p is TrailPage => typeof p?.path === "string" && typeof p?.at === "string").slice(-MAX_PAGES)
      : [];
    const errors = Array.isArray(v.errors)
      ? v.errors
          .filter(
            (e): e is TrailError => SOURCES.includes(e?.source as ErrorSource) && typeof e?.message === "string" && typeof e?.at === "string",
          )
          .slice(-MAX_ERRORS)
      : [];
    return { pages, errors };
  } catch {
    return EMPTY_TRAIL;
  }
}

/** Nomi leggibili delle schermate, per la mail: "/app/sopralluoghi/…" → "Sopralluogo". */
const PAGE_NAMES: [RegExp, string][] = [
  [/^\/app\/?$/, "Home"],
  [/^\/app\/sopralluoghi\/[^/]+/, "Sopralluogo"],
  [/^\/app\/attivita/, "Attività"],
  [/^\/app\/clienti\/nuovo/, "Nuovo cliente"],
  [/^\/app\/clienti\/[^/]+/, "Cliente"],
  [/^\/app\/clienti/, "Clienti"],
  [/^\/app\/listino/, "Listino"],
  [/^\/app\/statistiche/, "Statistiche"],
  [/^\/app\/tu\/abbonamento/, "Abbonamento"],
  [/^\/app\/tu\/impresa/, "Dati dell'impresa"],
  [/^\/app\/tu\/tariffe/, "Tariffe e ricarichi"],
  [/^\/app\/tu\/documento/, "Documento PDF"],
  [/^\/app\/tu\/aspetto/, "Aspetto"],
  [/^\/app\/tu/, "Impostazioni"],
];

export function pageName(path: string): string {
  const clean = path.split("?")[0];
  return PAGE_NAMES.find(([re]) => re.test(clean))?.[1] ?? clean;
}

/** "Home › Sopralluogo › Preventivo": le ultime schermate in una riga. */
export function trailLine(pages: TrailPage[]): string {
  return pages.map((p) => pageName(p.path)).join(" › ");
}
