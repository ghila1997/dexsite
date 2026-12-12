import { GROUPS_KEY } from "./build";
import { GROUP_LABELS, priceLevel } from "./price-view";
import type { QuoteSettings, QuoteWarnings } from "./types";

/**
 * Riassunti delle opzioni del preventivo nel pannello d'invio: ogni riga dice gia' cosa contiene,
 * cosi' si apre solo quando c'e' da cambiare qualcosa.
 */

export function lookSummary(
  s: QuoteSettings,
  rooms: { key: string; label: string }[],
  kinds: { key: string; label: string }[] = [],
): string {
  const level = priceLevel(s);
  if (s.groupMode === "none") return level === "total" ? "Solo totale finale" : "Prezzo su ogni riga";
  const name = GROUP_LABELS[s.groupMode];
  if (level === "total") return `${name} · solo totale finale`;
  if (level === "items") return `${name} · prezzo su ogni riga`;
  const groups = s.groupMode === "room" ? rooms : kinds;
  const byGroup = s.groupSettings[GROUPS_KEY]?.totalOnly ?? false;
  const only = groups.filter((r) => s.groupSettings[r.key]?.totalOnly ?? byGroup).map((r) => r.label);
  if (only.length === 0 || only.length === groups.length) return `${name} · totale di ogni gruppo`;
  return `${name} · ${only.join(", ")} solo totale`;
}

export function includedSummary(s: QuoteSettings, excludedCount: number): string {
  const parts = [
    s.includedNotes ? "compreso indicato" : null,
    excludedCount ? `${excludedCount} ${excludedCount === 1 ? "riga esclusa" : "righe escluse"}` : null,
    s.excludedNotes ? firstLine(s.excludedNotes, 30) : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Nessuna nota";
}

export function conditionsSummary(s: QuoteSettings): string {
  return s.conditions ? firstLine(s.conditions, 48) : "Nessuna condizione";
}

function firstLine(text: string, max: number): string {
  const t = text.trim().replace(/\s+/g, " ");
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** Una voce con le cose da controllare, tutte insieme: "Sostituzione prese: senza prezzo, senza tempo di lavoro". */
export type RowWarning = { id: string; title: string; texts: string[] };

/** Id della riga Manodopera negli avvisi (vedi build.ts). */
const LABOR_ID = "manodopera";

/**
 * Gli avvisi che non bloccano, raccolti per voce (una riga per voce, nell'ordine in cui arrivano) piu' quelli generali.
 * Una voce gia' in "Prima di inviare" non ripete "senza prezzo": il motivo e' lo stesso.
 */
export function warningRows(w: QuoteWarnings): { rows: RowWarning[]; general: string[] } {
  const blocked = new Set(sendBlockers(w).map((b) => b.id));
  const rows = new Map<string, RowWarning>();
  const add = (id: string, title: string, text: string) => {
    const r = rows.get(id) ?? { id, title, texts: [] };
    if (!r.texts.includes(text)) r.texts.push(text);
    rows.set(id, r);
  };
  const general: string[] = [];
  for (const u of w.unpriced) if (!blocked.has(u.id)) add(u.id, u.title, "senza prezzo");
  for (const m of w.missingQuantity) add(m.id, m.title, "quantità mancante, esclusa dal preventivo");
  for (const m of w.missingRate) {
    if (m.id === LABOR_ID) general.push("Tariffa oraria non impostata: la Manodopera è senza prezzo (Impostazioni › Tariffe e ricarichi).");
    else add(m.id, m.title, m.kind === "day" ? "tariffa giornaliera mancante" : "tariffa oraria mancante");
  }
  for (const m of w.laborMissing ?? []) add(m.id, m.title, "tempo di lavoro non indicato");
  for (const m of w.includedNoTime ?? []) add(m.id, m.title, "manodopera inclusa senza tempo");
  for (const t of w.blockingTasks) add(t.id, t.title, `prezzo di «${t.itemTitle}» in sospeso`);
  for (const u of w.internalPriced) add(u.id, u.title, "riga interna con prezzo, esclusa dal totale");
  if (w.empty) general.unshift("Preventivo vuoto: aggiungi almeno una riga.");
  if (w.noLabor) general.push("Nessun tempo di lavoro indicato: il preventivo è senza manodopera.");
  if (w.laborAdded) general.push(`Un vocale ha aggiunto ${String(w.laborAdded).replace(".", ",")} ore dopo il totale impostato: verifica la Manodopera.`);
  if (w.discountTooHigh) general.push("Sconto superiore al totale: ridotto al totale.");
  return { rows: [...rows.values()], general };
}

/** Quante cose "Da controllare": una per voce e una per ogni avviso generale. Non bloccano l'invio. */
export function countWarnings(w: QuoteWarnings): number {
  const { rows, general } = warningRows(w);
  return rows.length + general.length;
}

/** Una cosa che impedisce l'invio, con la riga a cui porta. */
export type SendBlocker = { id: string; title: string; text: string };

/**
 * Cio' che blocca l'invio: un materiale senza prezzo d'acquisto o un prezzo sotto il costo (si andrebbe in perdita).
 * Gli altri avvisi (in `countWarnings`) non bloccano.
 */
export function sendBlockers(w: QuoteWarnings): SendBlocker[] {
  return [
    ...w.missingPurchase.map((m) => ({
      id: m.id,
      title: m.title,
      text: m.material ? "manca il prezzo d'acquisto" : "manca il costo del materiale",
    })),
    ...w.belowCost.map((b) => ({ id: b.id, title: b.title, text: "prezzo inferiore al costo" })),
  ];
}
