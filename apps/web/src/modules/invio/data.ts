import type { ClientQuote, QuoteSettings } from "@/modules/preventivo/types";

/**
 * Tutto quello che finisce nel PDF, e niente di piu'. E' anche la "fotografia" salvata a ogni invio
 * (`quotes.sent_snapshot`): per questo e' JSON puro e ha una versione.
 * Nasce solo da `ClientQuote` (la riga per il cliente non ha acquisto, ricarico, costi ne' margine)
 * e senza gli avvisi, che possono nominare voci interne.
 */
export type QuotePdfData = {
  v: 1;
  /** "2026-001"; null = bozza. */
  number: string | null;
  /** Giorno del preventivo, "2026-12-07". */
  date: string;
  /**
   * Oggetto del preventivo: il titolo del lavoro ("Rifacimento bagno"), proposto dall'AI e correggibile. Manca nelle
   * fotografie salvate prima del 2026-12-10 e quando il lavoro non ha ancora un titolo: il PDF dice solo "Preventivo".
   */
  subject?: string | null;
  business: {
    name: string | null;
    vatNumber: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
  };
  /** Il cliente con il suo indirizzo e i dati fiscali (questi mancano nelle fotografie vecchie). */
  client: PdfClient;
  /**
   * Dove si fanno i lavori (l'indirizzo del sopralluogo). Nelle fotografie salvate prima del 2026-12-08 non c'e':
   * li' `client.address` era l'indirizzo del cantiere, e `parseSnapshot` lo sposta qui.
   */
  workAddress?: string | null;
  quote: Omit<ClientQuote, "warnings" | "laborCostHours">;
  includedNotes: string | null;
  excludedNotes: string | null;
  conditions: string | null;
  /** Spazio per data e firma di accettazione; manca nelle fotografie salvate prima che si potesse togliere (= si'). */
  signature?: boolean;
  /** Piè di pagina "Preparato con dexsite", sempre presente; manca nelle fotografie salvate prima (= no, come erano partite). */
  brand?: boolean;
};

export type PdfClient = {
  name: string | null;
  address: string | null;
  taxCode?: string | null;
  vatNumber?: string | null;
  /** Contatti del cliente (mancano nelle fotografie salvate prima del 2026-12-08). */
  phone?: string | null;
  email?: string | null;
};

/** Il cliente come esce dal database (`clients`), per il PDF. */
export function toPdfClient(
  c: { name: string; address: string | null; tax_code: string | null; vat_number: string | null; phone?: string | null; email?: string | null } | null,
): PdfClient {
  return {
    name: c?.name ?? null,
    address: c?.address ?? null,
    taxCode: c?.tax_code ?? null,
    vatNumber: c?.vat_number ?? null,
    phone: c?.phone ?? null,
    email: c?.email ?? null,
  };
}

export type BusinessRow = {
  business_name?: string | null;
  vat_number?: string | null;
  phone?: string | null;
  contact_email?: string | null;
  address?: string | null;
  pdf_signature?: boolean | null;
};

/**
 * I dati dell'impresa che un preventivo professionale deve avere e che mancano: si avvisa prima di inviare,
 * senza bloccare. L'email no: basta il telefono per farsi trovare.
 */
export function missingBusinessData(b: BusinessRow | null | undefined): string[] {
  const has = (x: string | null | undefined) => !!x?.trim();
  const out: string[] = [];
  if (!has(b?.business_name)) out.push("la ragione sociale");
  if (!has(b?.address)) out.push("l'indirizzo");
  if (!has(b?.vat_number)) out.push("la partita IVA");
  if (!has(b?.phone)) out.push("il telefono");
  return out;
}

export function formatQuoteNumber(year: number | null | undefined, n: number | null | undefined): string | null {
  if (!year || !n) return null;
  return `${year}-${String(n).padStart(3, "0")}`;
}

/** Giorno di Roma di `now`, "aaaa-mm-gg". */
export function romeDay(now: Date): string {
  // en-CA scrive le date come aaaa-mm-gg.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function buildPdfData(input: {
  quote: ClientQuote;
  settings: Pick<QuoteSettings, "includedNotes" | "excludedNotes" | "conditions">;
  business: BusinessRow | null;
  client: PdfClient;
  workAddress: string | null;
  number: string | null;
  now: Date;
  /** Il titolo del lavoro, se c'e' (non quello provvisorio). */
  subject?: string | null;
}): QuotePdfData {
  // Gli avvisi restano fuori: possono contenere titoli di voci interne.
  // Anche le ore per il margine: sono solo per l'artigiano.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { warnings, laborCostHours, ...quote } = input.quote;
  const b = input.business;
  return {
    v: 1,
    number: input.number,
    date: romeDay(input.now),
    subject: input.subject?.trim() || null,
    business: {
      name: b?.business_name ?? null,
      vatNumber: b?.vat_number ?? null,
      phone: b?.phone ?? null,
      email: b?.contact_email ?? null,
      address: b?.address ?? null,
    },
    client: {
      name: input.client.name,
      address: input.client.address,
      taxCode: input.client.taxCode ?? null,
      vatNumber: input.client.vatNumber ?? null,
      phone: input.client.phone ?? null,
      email: input.client.email ?? null,
    },
    workAddress: input.workAddress,
    quote,
    includedNotes: input.settings.includedNotes,
    excludedNotes: input.settings.excludedNotes,
    conditions: input.settings.conditions,
    signature: b?.pdf_signature ?? true,
    brand: true,
  };
}

/** JSON con le chiavi in ordine alfabetico: il database (jsonb) restituisce la copia salvata con le chiavi riordinate. */
function stableJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined ? "null" : stableJson(x))).join(",")}]`;
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    const keys = Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableJson(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(v) ?? "null";
}

/**
 * Il contenuto per il cliente e' cambiato dall'ultimo invio? Numero, data, oggetto e dati dell'impresa non contano, e del
 * cliente solo nome e luogo dei lavori (indirizzo e dati fiscali si correggono in anagrafica, non nel preventivo).
 * L'oggetto e' il nome del lavoro, non il suo contenuto: rinominarlo non chiede un nuovo invio.
 */
export function changedSince(current: QuotePdfData, sent: QuotePdfData | null): boolean {
  if (!sent) return false;
  const content = (d: QuotePdfData) =>
    stableJson([d.client.name, d.workAddress ?? null, d.quote, d.includedNotes, d.excludedNotes, d.conditions]);
  return content(current) !== content(sent);
}

/** Legge una fotografia salvata; null se manca o non e' di una versione nota. */
export function parseSnapshot(v: unknown): QuotePdfData | null {
  if (!v || typeof v !== "object") return null;
  const d = v as Partial<QuotePdfData>;
  if (d.v !== 1 || typeof d.date !== "string" || !d.quote || !d.business || !d.client) return null;
  // Fotografia di prima del luogo dei lavori: l'indirizzo del cliente era quello del cantiere.
  if (!("workAddress" in d)) return { ...(d as QuotePdfData), client: { ...d.client, address: null }, workAddress: d.client.address ?? null };
  return d as QuotePdfData;
}

/** "Preventivo 2026-001 - Rossi.pdf": solo caratteri che ogni telefono accetta in un nome di file. */
export function pdfFileName(number: string | null, clientName: string | null): string {
  const who = (clientName ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 .'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40)
    .trim();
  const parts = ["Preventivo", number ?? "bozza"];
  return `${parts.join(" ")}${who ? ` - ${who}` : ""}.pdf`;
}

/**
 * Il font standard del PDF (Helvetica) conosce solo i caratteri dell'Europa occidentale (WinAnsi):
 * accenti, €, ×, · ci sono; segni come − o le emoji no e uscirebbero come simboli strani.
 * Si traducono i piu' comuni e si tolgono gli altri.
 */
const WIN_ANSI_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const REPLACE: Record<string, string> = { "−": "-", "‐": "-", "‑": "-", "′": "'", "″": '"', "≤": "<=", "≥": ">=", "→": "->", " ": " " };

// I caratteri del PDF (Inter e Source Serif 4, parte latina) non hanno queste lettere: si scrivono senza segno.
const NO_GLYPH: Record<string, string> = { Š: "S", š: "s", Ž: "Z", ž: "z", Ÿ: "Y", ƒ: "f" };

export function pdfText(s: string): string {
  let out = "";
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (NO_GLYPH[ch]) out += NO_GLYPH[ch];
    else if (c === 10 || (c >= 32 && c <= 126) || (c >= 160 && c <= 255) || WIN_ANSI_EXTRA.includes(ch)) out += ch;
    else if (REPLACE[ch]) out += REPLACE[ch];
    else if (c === 9) out += " ";
  }
  return out;
}

/** Formato di un'immagine dai primi byte: il logo entra nel PDF solo se e' PNG o JPG davvero. */
export function imageFormat(bytes: Uint8Array): "png" | "jpg" | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  return null;
}

