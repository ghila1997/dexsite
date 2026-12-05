import type { CatalogEntry } from "./types";

const MAX_SYNONYMS = 20;

/** Forma confrontabile di un nome: minuscolo, spazi singoli, senza punteggiatura ai bordi. */
export function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

/** Voce con nome o sinonimo IDENTICO (normalizzato). Nessuna somiglianza: o e' uguale o no. */
export function findExactMatch(catalog: CatalogEntry[], title: string): CatalogEntry | undefined {
  const key = normalizeName(title);
  if (!key) return undefined;
  return catalog.find((c) => normalizeName(c.name) === key || c.synonyms.some((s) => normalizeName(s) === key));
}

/** Sinonimi aggiornati con il nome detto, o null se non c'e' nulla da aggiungere. */
export function withSynonym(entry: CatalogEntry, title: string): string[] | null {
  const key = normalizeName(title);
  if (!key || key === normalizeName(entry.name)) return null;
  if (entry.synonyms.some((s) => normalizeName(s) === key)) return null;
  if (entry.synonyms.length >= MAX_SYNONYMS) return null;
  return [...entry.synonyms, title.trim()];
}
