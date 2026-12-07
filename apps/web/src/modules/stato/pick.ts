export type PickSite = { id: string; address: string; clientId: string; clientName: string; lastUsed: string };
export type PickClientRef = { id: string; name: string };

type RawSite = {
  id: string;
  address: string;
  created_at: string;
  clients: { id: string; name: string } | null;
  inspections: { started_at: string }[] | null;
};

/** Una riga per cantiere ("Anna · Via Olona, 13"), dal piu' usato di recente (ultimo sopralluogo, o creazione). */
export function toPickSites(rows: RawSite[]): PickSite[] {
  return rows
    .filter((r) => r.clients)
    .map((r) => {
      const last = (r.inspections ?? []).reduce((m, i) => (i.started_at > m ? i.started_at : m), r.created_at);
      return { id: r.id, address: r.address, clientId: r.clients!.id, clientName: r.clients!.name, lastUsed: last };
    })
    .sort((a, b) => b.lastUsed.localeCompare(a.lastUsed));
}

export function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Un cliente con i suoi cantieri (dal piu' usato), per la scelta "prima il cliente, poi il cantiere". */
export type PickClient = { id: string; name: string; sites: PickSite[]; lastUsed: string };

/**
 * Clienti dal piu' usato di recente (il loro cantiere piu' recente); quelli senza cantieri in fondo, per nome.
 * `sites` arriva gia' ordinato da `toPickSites`.
 */
export function toPickClients(sites: PickSite[], clients: PickClientRef[]): PickClient[] {
  const byClient = new Map<string, PickSite[]>();
  for (const s of sites) byClient.set(s.clientId, [...(byClient.get(s.clientId) ?? []), s]);
  return clients
    .map((c) => {
      const own = byClient.get(c.id) ?? [];
      return { id: c.id, name: c.name, sites: own, lastUsed: own[0]?.lastUsed ?? "" };
    })
    .sort((a, b) => b.lastUsed.localeCompare(a.lastUsed) || a.name.localeCompare(b.name, "it"));
}

/** Ricerca per nome del cliente o indirizzo di uno dei suoi cantieri. */
export function filterPickClients(clients: PickClient[], query: string): PickClient[] {
  const q = norm(query);
  return q ? clients.filter((c) => norm([c.name, ...c.sites.map((s) => s.address)].join(" ")).includes(q)) : clients;
}
