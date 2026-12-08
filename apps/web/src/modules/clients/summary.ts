import type { Job } from "@/modules/stato/overview";
import { uniqueAddresses } from "@/modules/stato/pick";

export type ClientRow = { id: string; name: string; created_at: string; address: string | null };

export type ClientSummary = {
  id: string;
  name: string;
  /** L'indirizzo del cliente. */
  address: string | null;
  /** Il suo indirizzo e quelli dei suoi lavori: per la ricerca. */
  addresses: string[];
  jobCount: number;
  /** L'ultimo lavoro (sopralluogo piu' recente), se c'e'. */
  last: Job | null;
  /** Ha almeno un preventivo inviato in attesa di risposta. */
  waiting: boolean;
  /** Per l'ordine: ultimo sopralluogo, altrimenti la creazione del cliente. */
  activity: string;
};

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Un riepilogo per cliente, dal piu' attivo di recente. I lavori sono gia' in ordine dal piu' recente. */
export function summarizeClients(clients: ClientRow[], jobs: Job[]): ClientSummary[] {
  const byClient = new Map<string, Job[]>();
  for (const j of jobs) {
    if (!j.clientId) continue;
    byClient.set(j.clientId, [...(byClient.get(j.clientId) ?? []), j]);
  }
  return clients
    .map((c) => {
      const own = [...(byClient.get(c.id) ?? [])].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
      const last = own[0] ?? null;
      return {
        id: c.id,
        name: c.name,
        address: c.address,
        addresses: [c.address, ...own.map((j) => j.address)].filter((a): a is string => !!a),
        jobCount: own.length,
        last,
        waiting: own.some((j) => j.status === "sent"),
        activity: last && last.startedAt > c.created_at ? last.startedAt : c.created_at,
      };
    })
    .sort((a, b) => b.activity.localeCompare(a.activity));
}

/** Cerca nel nome e negli indirizzi, senza badare a maiuscole e accenti. */
export function matchesQuery(client: Pick<ClientSummary, "name" | "addresses">, query: string): boolean {
  const q = norm(query);
  if (!q) return true;
  return [client.name, ...client.addresses].some((t) => norm(t).includes(q));
}

export type ClientTotals = { waiting: number; won: number; quotes: number };

/** I tre numeri della scheda cliente: in attesa (inviati), lavori presi (accettati), preventivi fatti. */
export function clientTotals(jobs: Job[]): ClientTotals {
  const sum = (js: Job[]) => Math.round(js.reduce((s, j) => s + (j.total ?? 0), 0) * 100) / 100;
  return {
    waiting: sum(jobs.filter((j) => j.status === "sent")),
    won: sum(jobs.filter((j) => j.status === "accepted")),
    quotes: jobs.filter((j) => j.total !== null || j.status !== "draft").length,
  };
}

export type WorkAddress = { address: string; jobs: number; ownAddress: boolean };

/**
 * Gli indirizzi dei lavori di un cliente: quelli dei suoi sopralluoghi (dal piu' recente) e il suo, senza doppioni
 * ("Via Roma 12" e "via roma 12," sono lo stesso), con quanti sopralluoghi ci sono stati.
 */
export function workAddresses(clientAddress: string | null, jobs: Pick<Job, "address" | "startedAt">[]): WorkAddress[] {
  const key = (a: string) => norm(a).replace(/[.,]/g, "");
  const own = clientAddress?.trim() ? key(clientAddress) : null;
  const sorted = [...jobs].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const list = uniqueAddresses([...sorted.map((j) => j.address), clientAddress]);
  return list.map((address) => ({
    address,
    jobs: jobs.filter((j) => j.address?.trim() && key(j.address) === key(address)).length,
    ownAddress: key(address) === own,
  }));
}
