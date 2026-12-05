type Sortable = { id: string; sortOrder: number };

/**
 * Sposta una riga su o giu' scambiandone la posizione con la vicina.
 * Restituisce le nuove posizioni delle due righe coinvolte (vuoto ai bordi).
 */
export function moveItem(rows: Sortable[], id: string, direction: "up" | "down"): Sortable[] {
  const sorted = [...rows].sort((a, b) => a.sortOrder - b.sortOrder);
  const index = sorted.findIndex((r) => r.id === id);
  if (index === -1) return [];
  const neighbor = sorted[direction === "up" ? index - 1 : index + 1];
  if (!neighbor) return [];
  const row = sorted[index];
  return [
    { id: row.id, sortOrder: neighbor.sortOrder },
    { id: neighbor.id, sortOrder: row.sortOrder },
  ];
}
