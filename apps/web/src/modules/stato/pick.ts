/**
 * Un cliente per la scelta: il suo indirizzo e gli indirizzi dei suoi sopralluoghi (dal piu' recente, senza doppioni).
 * `lastUsed`: l'ultimo sopralluogo, o la creazione del cliente.
 */
export type PickClient = { id: string; name: string; address: string | null; used: string[]; lastUsed: string };

export type RawPickClient = {
  id: string;
  name: string;
  address: string | null;
  created_at: string;
  inspections: { address: string | null; started_at: string }[] | null;
};

export function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Indirizzi diversi, nell'ordine dato; "Via Olona 13" e "via olona 13" sono lo stesso. */
export function uniqueAddresses(list: (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const a of list) {
    const v = a?.trim();
    if (!v) continue;
    const k = norm(v).replace(/[.,]/g, "");
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out;
}

/** Clienti dal piu' usato di recente; a parita', per nome. */
export function toPickClients(rows: RawPickClient[]): PickClient[] {
  return rows
    .map((r) => {
      const insp = [...(r.inspections ?? [])].sort((a, b) => b.started_at.localeCompare(a.started_at));
      return {
        id: r.id,
        name: r.name,
        address: r.address?.trim() || null,
        used: uniqueAddresses(insp.map((i) => i.address)),
        lastUsed: insp[0]?.started_at ?? r.created_at,
      };
    })
    .sort((a, b) => b.lastUsed.localeCompare(a.lastUsed) || a.name.localeCompare(b.name, "it"));
}

/** L'indirizzo proposto per un nuovo sopralluogo: l'ultimo usato con lui, altrimenti il suo. */
export function defaultAddress(c: Pick<PickClient, "address" | "used">): string {
  return c.used[0] ?? c.address ?? "";
}

/** Gli indirizzi da toccare per sceglierne uno: quelli gia' usati e il suo. */
export function addressChoices(c: Pick<PickClient, "address" | "used">): string[] {
  return uniqueAddresses([...c.used, c.address]).slice(0, 6);
}

/** Ricerca per nome o per uno dei suoi indirizzi. */
export function filterPickClients(clients: PickClient[], query: string): PickClient[] {
  const q = norm(query);
  return q ? clients.filter((c) => norm([c.name, c.address ?? "", ...c.used].join(" ")).includes(q)) : clients;
}
