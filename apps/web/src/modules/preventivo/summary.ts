import { PRICE_VIEW_LABELS, priceView } from "./price-view";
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
  const view = priceView(s);
  if (view !== "room" && view !== "kind") return PRICE_VIEW_LABELS[view];
  const groups = view === "room" ? rooms : kinds;
  const name = PRICE_VIEW_LABELS[view];
  const only = groups.filter((r) => s.groupSettings[r.key]?.totalOnly).map((r) => r.label);
  if (only.length === 0) return `${name}, voce per voce`;
  if (only.length === groups.length) return `${name}, solo i totali`;
  return `${name} · ${only.join(", ")} solo il totale`;
}

export function includedSummary(s: QuoteSettings, excludedCount: number): string {
  const parts = [
    s.includedNotes ? "compreso scritto" : null,
    excludedCount ? `${excludedCount} ${excludedCount === 1 ? "voce esclusa" : "voci escluse"}` : null,
    s.excludedNotes ? firstLine(s.excludedNotes, 30) : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Niente da aggiungere";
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
    (w.discountTooHigh ? 1 : 0)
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
      text: m.material ? "manca il prezzo d'acquisto" : "manca quanto spendi di materiale",
    })),
    ...w.belowCost.map((b) => ({ id: b.id, title: b.title, text: "il prezzo è sotto il costo" })),
  ];
}
