export const GENERAL_LABEL = "Generale";

type Roomed = { room: string | null; sortOrder: number };

export type RoomGroup<T> = {
  /** Chiave stabile: nome normalizzato (vuota per "Generale"). */
  key: string;
  /** null per le righe senza ambiente. */
  room: string | null;
  label: string;
  items: T[];
};

function norm(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Raggruppa le righe per ambiente. "cucina", " Cucina " e "CUCINA" sono lo stesso ambiente;
 * il nome mostrato e' quello della prima riga. Le righe senza ambiente stanno in "Generale", in fondo.
 */
export function groupByRoom<T extends Roomed>(rows: T[]): RoomGroup<T>[] {
  const byKey = new Map<string, RoomGroup<T>>();
  const sorted = [...rows].sort((a, b) => a.sortOrder - b.sortOrder);
  for (const row of sorted) {
    const name = row.room?.trim() ? row.room.trim() : null;
    const key = name ? norm(name) : "";
    let group = byKey.get(key);
    if (!group) {
      group = { key, room: name, label: name ?? GENERAL_LABEL, items: [] };
      byKey.set(key, group);
    }
    group.items.push(row);
  }
  const groups = [...byKey.values()];
  return [...groups.filter((g) => g.room !== null), ...groups.filter((g) => g.room === null)];
}

/** Ambienti distinti (primo nome incontrato), senza doppioni di maiuscole o spazi. */
export function roomsOf(rows: { room: string | null }[]): string[] {
  const seen = new Map<string, string>();
  for (const row of rows) {
    const name = row.room?.trim();
    if (name && !seen.has(norm(name))) seen.set(norm(name), name);
  }
  return [...seen.values()];
}

/** Nome da usare per un ambiente: quello gia' esistente se c'e' (anche se scritto diversamente). */
export function canonicalRoom(known: Map<string, string>, room: string | null | undefined): string | null {
  const name = room?.trim();
  if (!name) return null;
  const existing = known.get(norm(name));
  if (existing) return existing;
  known.set(norm(name), name);
  return name;
}

export function knownRooms(rows: { room: string | null }[]): Map<string, string> {
  return new Map(roomsOf(rows).map((r) => [norm(r), r]));
}

/** Chiave di raggruppamento: uguale per scritture diverse dello stesso ambiente, vuota se non c'e' ambiente. */
export function roomKey(room: string | null | undefined): string {
  return room?.trim() ? norm(room) : "";
}

/** Si raggruppa solo se almeno una riga ha un ambiente: altrimenti l'elenco resta piatto. */
export function shouldGroup(rows: { room: string | null }[]): boolean {
  return rows.some((r) => roomKey(r.room) !== "");
}
