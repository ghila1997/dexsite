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

/** Quante cose "Da controllare": si ricordano nel pannello d'invio, non lo bloccano. */
export function countWarnings(w: QuoteWarnings): number {
  return (
    (w.empty ? 1 : 0) +
    w.unpriced.length +
    w.missingQuantity.length +
    w.missingRate.length +
    w.blockingTasks.length +
    w.internalPriced.length +
    (w.discountTooHigh ? 1 : 0) +
    ((w.laborMissing?.length ?? 0) > 0 ? 1 : 0) +
    (w.noLabor ? 1 : 0) +
    (w.laborAdded ? 1 : 0) +
    (w.includedNoTime?.length ?? 0)
  );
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
