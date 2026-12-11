/** Quante schede di sopralluogo si preparano in anticipo da un elenco (le prime, cioe' le piu' recenti). */
export const PREFETCH_COUNT = 10;

/** Una scheda in memoria da meno di cosi' non si richiede: e' gia' pronta. */
export const PREFETCH_FRESH_MS = 2 * 60 * 1000;

/**
 * Quali schede preparare: le prime `count` dell'elenco, senza doppioni, saltando quelle gia' in memoria e fresche.
 * `updatedAt` dice quando una scheda e' arrivata in memoria (0 o undefined se non c'e').
 */
export function prefetchPlan(ids: string[], updatedAt: (id: string) => number | undefined, now: number, count = PREFETCH_COUNT, freshMs = PREFETCH_FRESH_MS): string[] {
  const out: string[] = [];
  for (const id of new Set(ids)) {
    if (out.length >= count) break;
    const at = updatedAt(id);
    if (at && now - at < freshMs) continue;
    out.push(id);
  }
  return out;
}
