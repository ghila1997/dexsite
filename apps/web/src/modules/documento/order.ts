type Sortable = { id: string; sortOrder: number };

/** Sotto questa distanza tra due posizioni vicine si rinumera tutto l'elenco. */
const MIN_GAP = 1e-6;

/**
 * Porta una riga alla posizione `toIndex` dell'elenco ordinato (contata senza la riga stessa,
 * come la vede chi la trascina). Di solito cambia solo la riga spostata, a meta' tra le due vicine;
 * se lo spazio tra le vicine e' finito rinumera tutto l'elenco (1000, 2000, ...).
 * Restituisce le posizioni da salvare (vuoto se la riga resta dov'e').
 */
export function placeItem(rows: Sortable[], id: string, toIndex: number): Sortable[] {
  const sorted = [...rows].sort((a, b) => a.sortOrder - b.sortOrder);
  const from = sorted.findIndex((r) => r.id === id);
  if (from === -1) return [];
  const others = sorted.filter((r) => r.id !== id);
  const to = Math.max(0, Math.min(Math.round(toIndex), others.length));
  if (to === from) return [];
  const prev = others[to - 1];
  const next = others[to];
  if (prev && next) {
    if (next.sortOrder - prev.sortOrder > MIN_GAP * 2) return [{ id, sortOrder: (prev.sortOrder + next.sortOrder) / 2 }];
    const renumbered = [...others.slice(0, to), sorted[from], ...others.slice(to)];
    return renumbered
      .map((r, i) => ({ id: r.id, sortOrder: (i + 1) * 1000 }))
      .filter((r) => r.sortOrder !== sorted.find((s) => s.id === r.id)?.sortOrder);
  }
  if (next) return [{ id, sortOrder: next.sortOrder - 1000 }];
  if (prev) return [{ id, sortOrder: prev.sortOrder + 1000 }];
  return [];
}
