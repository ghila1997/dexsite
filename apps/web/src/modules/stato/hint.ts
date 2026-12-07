import { z } from "zod";
import type { Suggestion } from "./assign-box";

/** Cliente e indirizzo nominati nel vocale, come li salva l'elaborazione (`inspections.client_hint`). */
export type ClientHint = { name: string | null; address: string | null };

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

export type SiteRef = { id: string; address: string; clientId: string; clientName: string };

/**
 * Dal suggerimento al cantiere, deciso dal codice e mai dall'AI. Un cantiere solo se e' l'unico possibile (e allora
 * l'elaborazione lo assegna da sola, `autoSiteId`): con due "Anna" o due indirizzi uguali non si propone nulla.
 * Un cliente noto con piu' cantieri, o con un indirizzo detto che non e' tra i suoi: si propone il cliente, e
 * l'artigiano sceglie o aggiunge il cantiere. Senza corrispondenze: un cliente nuovo con quello che e' stato detto.
 */
export function matchHint(hint: ClientHint | null, sites: SiteRef[]): Suggestion | null {
  if (!hint) return null;
  const byName = (list: SiteRef[]) => {
    const want = hint.name ? nameTokens(hint.name) : [];
    if (want.length === 0) return list;
    return list.filter((s) => {
      const have = nameTokens(s.clientName);
      return want.every((w) => have.includes(w));
    });
  };

  if (hint.address) {
    const key = addressKey(hint.address);
    if (key.length >= 3) {
      const byAddr = sites.filter((s) => {
        const k = addressKey(s.address);
        return k === key || k.startsWith(`${key} `) || key.startsWith(`${k} `);
      });
      const narrowed = byAddr.length > 1 ? byName(byAddr) : byAddr;
      if (narrowed.length === 1) return toSite(narrowed[0]);
      if (byAddr.length > 0) return null;
    }
  }

  if (hint.name && nameTokens(hint.name).length > 0) {
    const named = byName(sites);
    const clients = new Set(named.map((s) => s.clientId));
    // Detto un indirizzo che non e' tra i cantieri: e' un cantiere nuovo di quel cliente, non quello vecchio.
    const otherAddress = !!hint.address && addressKey(hint.address).length >= 3;
    if (named.length === 1 && !otherAddress) return toSite(named[0]);
    if (clients.size === 1) return { kind: "client", clientId: named[0].clientId, clientName: named[0].clientName, address: hint.address };
    // Piu' clienti con quel nome: decide l'artigiano.
    if (clients.size > 1) return null;
  }

  return { kind: "new", name: hint.name, address: hint.address };
}

/** Il cantiere da assegnare da solo: solo quando il suggerimento porta a un cantiere unico. */
export function autoSiteId(hint: ClientHint | null, sites: SiteRef[]): string | null {
  const s = matchHint(hint, sites);
  return s?.kind === "site" ? s.siteId : null;
}

function toSite(s: SiteRef): Suggestion {
  return { kind: "site", siteId: s.id, clientName: s.clientName, address: s.address };
}
