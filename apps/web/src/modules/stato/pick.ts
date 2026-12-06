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

/** Filtro della ricerca: cliente o indirizzo, senza maiuscole e accenti. */
export function filterSites(sites: PickSite[], query: string): PickSite[] {
  const q = norm(query);
  return q ? sites.filter((s) => norm(`${s.clientName} ${s.address}`).includes(q)) : sites;
}

export function filterClients(clients: PickClientRef[], query: string): PickClientRef[] {
  const q = norm(query);
  return q ? clients.filter((c) => norm(c.name).includes(q)) : clients;
}
