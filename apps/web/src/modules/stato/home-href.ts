import { QUOTE_STATUSES, type QuoteStatus } from "./status";

/** Filtri della Home: uno stato del preventivo oppure "da sollecitare" (inviati senza risposta da 7 giorni). */
export const HOME_FILTERS = [...QUOTE_STATUSES, "sollecitare"] as const;
export type HomeFilter = QuoteStatus | "sollecitare";

export const HOME_FILTER_LABEL: Record<HomeFilter, string> = {
  draft: "Bozza",
  sent: "Inviato",
  accepted: "Accettato",
  lost: "Rifiutato",
  sollecitare: "Da sollecitare",
};

export function parseHomeFilter(v: string | null | undefined): HomeFilter | null {
  return (HOME_FILTERS as readonly string[]).includes(v ?? "") ? (v as HomeFilter) : null;
}

/** Indirizzo della Home con ricerca e filtro (usato da server e client). */
export function homeHref(q: string, stato: string | null): string {
  const p = new URLSearchParams();
  if (q.trim()) p.set("q", q.trim());
  if (stato) p.set("stato", stato);
  const s = p.toString();
  return s ? `/app?${s}` : "/app";
}
