import { z } from "zod";
import { defaultAddress, type PickClient } from "./pick";

/** Cliente e indirizzo nominati nel vocale, come li salva l'elaborazione (`inspections.client_hint`). */
export type ClientHint = { name: string | null; address: string | null };

/** Cosa proporre in cima a un sopralluogo senza cliente. */
export type Suggestion =
  | { kind: "client"; clientId: string; clientName: string; address: string }
  | { kind: "new"; name: string | null; address: string | null };

const hintSchema = z.object({
  name: z.string().trim().max(120).nullable().catch(null),
  address: z.string().trim().max(200).nullable().catch(null),
});

/** Legge il suggerimento senza mai fallire; vuoto se non c'e' ne' nome ne' indirizzo. */
export function parseHint(raw: unknown): ClientHint | null {
  const parsed = hintSchema.safeParse(raw);
  if (!parsed.success) return null;
  const name = parsed.data.name || null;
  const address = parsed.data.address || null;
  return name || address ? { name, address } : null;
}

function base(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const STREET = new Set(["via", "v", "viale", "vle", "piazza", "p", "pza", "p za", "corso", "c", "so", "largo", "vicolo", "strada", "n", "numero", "civico"]);

/** "Via Olona, 13" e "v. olona 13" diventano "olona 13": si confronta il cuore dell'indirizzo. */
export function addressKey(s: string): string {
  return base(s)
    .split(" ")
    .filter((w) => w && !STREET.has(w))
    .join(" ");
}

function nameTokens(s: string): string[] {
  return base(s)
    .split(" ")
    .filter((w) => w.length > 1 && !["signora", "signor", "sig", "sigra", "dott", "ing", "la", "il"].includes(w));
}

/** Il cliente come serve al confronto: nome e indirizzi (il suo e quelli dei sopralluoghi, dal piu' recente). */
export type ClientRef = Pick<PickClient, "id" | "name" | "address" | "used">;

function sameAddress(a: string, b: string): boolean {
  const ka = addressKey(a);
  const kb = addressKey(b);
  return ka === kb || ka.startsWith(`${kb} `) || kb.startsWith(`${ka} `);
}

/**
 * Dal suggerimento al cliente, deciso dal codice e mai dall'AI. Un cliente solo se e' l'unico possibile: con due
 * "Anna" o lo stesso indirizzo per due clienti non si propone nulla e sceglie l'artigiano.
 * L'indirizzo proposto: quello detto nel vocale, altrimenti l'ultimo usato con quel cliente, altrimenti il suo.
 * Senza corrispondenze: un cliente nuovo con quello che e' stato detto.
 */
export function matchHint(hint: ClientHint | null, clients: ClientRef[]): Suggestion | null {
  if (!hint) return null;
  const want = hint.name ? nameTokens(hint.name) : [];
  const byName = (list: ClientRef[]) =>
    want.length === 0 ? list : list.filter((c) => want.every((w) => nameTokens(c.name).includes(w)));
  const toClient = (c: ClientRef): Suggestion => ({
    kind: "client",
    clientId: c.id,
    clientName: c.name,
    address: hint.address ?? defaultAddress(c),
  });

  if (hint.address && addressKey(hint.address).length >= 3) {
    const byAddr = clients.filter((c) => [c.address, ...c.used].some((a) => !!a && sameAddress(a, hint.address!)));
    const narrowed = byAddr.length > 1 ? byName(byAddr) : byAddr;
    if (narrowed.length === 1) return toClient(narrowed[0]);
    if (narrowed.length > 1) return null;
  }

  if (want.length > 0) {
    const named = byName(clients);
    if (named.length === 1) return toClient(named[0]);
    if (named.length > 1) return null;
  }

  return { kind: "new", name: hint.name, address: hint.address };
}

/** Il cliente da assegnare da solo durante l'elaborazione: solo quando il suggerimento porta a un cliente unico. */
export function autoAssign(hint: ClientHint | null, clients: ClientRef[]): { clientId: string; address: string | null } | null {
  const s = matchHint(hint, clients);
  return s?.kind === "client" ? { clientId: s.clientId, address: s.address || null } : null;
}
