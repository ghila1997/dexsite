import type { CatalogEntry } from "@/modules/listino/types";
import { normalizeName } from "@/modules/listino/synonyms";

/**
 * Voci del listino per quello che si sta scrivendo: prima quelle il cui nome (o un sinonimo) comincia
 * con le parole scritte, poi quelle che le contengono. A campo vuoto tutto il listino, in ordine di nome.
 */
export function searchCatalog(catalog: CatalogEntry[], query: string, limit = 8): CatalogEntry[] {
  const q = normalizeName(query);
  if (!q) return [...catalog].sort((a, b) => a.name.localeCompare(b.name, "it")).slice(0, 50);
  const words = q.split(" ");
  const scored: { entry: CatalogEntry; score: number }[] = [];
  for (const entry of catalog) {
    const names = [entry.name, ...entry.synonyms].map(normalizeName);
    let score = 0;
    for (const n of names) {
      if (n.startsWith(q)) score = Math.max(score, 3);
      else if (n.split(" ").some((w) => w.startsWith(q))) score = Math.max(score, 2);
      else if (words.every((w) => n.includes(w))) score = Math.max(score, 1);
    }
    if (score > 0) scored.push({ entry, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name, "it"))
    .slice(0, limit)
    .map((s) => s.entry);
}

/** Passo della quantita' con − e +: 1, o mezza unita' sotto l'uno. */
export function stepQuantity(current: number | null, dir: 1 | -1): number {
  const q = current ?? 0;
  const next = dir === 1 ? (q < 1 ? q + 0.5 : Math.floor(q) + 1) : q <= 1 ? q - 0.5 : Math.ceil(q) - 1;
  return Math.max(0, next);
}
