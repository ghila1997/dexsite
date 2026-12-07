import { formatEuro } from "@/modules/prezzi/format";
import type { Rounding } from "@/modules/prezzi/pricing";
import { PRICE_VIEW_LABELS, priceView } from "./price-view";
import type { QuoteSettings, QuoteWarnings } from "./types";

/**
 * Riassunti di "Prezzi e condizioni": ogni riga chiusa dice gia' cosa contiene,
 * cosi' si apre solo quando c'e' da cambiare qualcosa.
 */

const ROUNDING_SHORT: Record<Rounding, string> = { cent: "al centesimo", ten_cents: "ai 10 centesimi", euro: "all'euro" };

const n = (v: number) => new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 }).format(v);

export function pricesSummary(s: QuoteSettings): string {
  return [
    s.markup ? `Ricarico ${n(s.markup)}%` : "Materiali al costo",
    s.hourlyRate !== null ? `${n(s.hourlyRate)} €/ora` : null,
    s.dailyRate !== null ? `${n(s.dailyRate)} €/giorno` : null,
    `arrotondo ${ROUNDING_SHORT[s.rounding]}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function vatSummary(s: QuoteSettings): string {
  return `IVA ${s.vatRate}% · ${s.discount ? `sconto ${formatEuro(s.discount)}` : "nessuno sconto"}`;
}

export function lookSummary(s: QuoteSettings, rooms: { key: string; label: string }[]): string {
  const view = priceView(s);
  if (view !== "room") return PRICE_VIEW_LABELS[view];
  const only = rooms.filter((r) => s.groupSettings[r.key]?.totalOnly).map((r) => r.label);
  if (only.length === 0) return "Per stanza, voce per voce";
  if (only.length === rooms.length) return "Per stanza, solo i totali";
  return `Per stanza · ${only.join(", ")} solo il totale`;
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

/** La riga chiusa durante il sopralluogo: prezzi e IVA, il resto si vede aprendo. */
export function collapsedSummary(s: QuoteSettings): string {
  return [
    s.markup ? `Ricarico ${n(s.markup)}%` : null,
    s.hourlyRate !== null ? `${n(s.hourlyRate)} €/ora` : null,
    s.dailyRate !== null ? `${n(s.dailyRate)} €/giorno` : null,
    `IVA ${s.vatRate}%`,
  ]
    .filter(Boolean)
    .join(" · ");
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
