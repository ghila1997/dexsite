import { z } from "zod";
import { groupByRoom, roomKey } from "@/modules/documento/group";
import type { DocItem } from "@/modules/documento/types";
import { holdsMaterial, pickKind, type ItemKind } from "@/modules/listino/kind";
import { costsOf, rowFigures, type Costs } from "@/modules/prezzi/calc";
import { isBelowCost, needsPurchaseCost, round2, type PricingContext } from "@/modules/prezzi/pricing";
import type { ClientGroup, ClientLine, ClientNote, ClientQuote, GroupSettings, QuoteSettings } from "./types";

export function pricingOf(s: Pick<QuoteSettings, "markup" | "hourlyRate" | "dailyRate" | "rounding">): PricingContext {
  return { markup: s.markup, hourlyRate: s.hourlyRate, dailyRate: s.dailyRate, rounding: s.rounding };
}

/** Chiave del gruppo unico quando non si raggruppa. */
export const ALL_KEY = "*";
/** "Totale di ogni gruppo": vale per i gruppi senza una scelta propria (anche quelli che arrivano dopo). */
export const GROUPS_KEY = "*gruppi";

const groupSettingSchema = z.object({ totalOnly: z.boolean() });

/** Legge `quotes.group_settings` senza mai fallire: le voci non valide si scartano. */
export function parseGroupSettings(raw: unknown): GroupSettings {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: GroupSettings = {};
  for (const [key, value] of Object.entries(raw)) {
    const parsed = groupSettingSchema.safeParse(value);
    if (parsed.success) out[key] = { totalOnly: parsed.data.totalOnly };
  }
  return out;
}

/**
 * Gruppi della vista "Per tipo", nell'ordine in cui li legge il cliente. "Lavori" = tutta la manodopera,
 * a misura o a tempo, con o senza materiale.
 */
export const KIND_GROUPS: { kind: ItemKind; key: string; label: string }[] = [
  { kind: "work", key: "tipo:work", label: "Lavori" },
  { kind: "material", key: "tipo:material", label: "Materiali" },
  { kind: "expense", key: "tipo:expense", label: "Spese" },
];

function groupByKind(rows: DocItem[]): { key: string; label: string | null; rows: DocItem[] }[] {
  return KIND_GROUPS.map((g) => ({ key: g.key, label: g.label as string | null, rows: rows.filter((r) => pickKind(r.kind) === g.kind) })).filter(
    (g) => g.rows.length > 0,
  );
}

function toLine(row: DocItem, showPrice: boolean, ctx: PricingContext): ClientLine {
  const f = rowFigures(row, ctx);
  // "" = materiale compreso senza dire quale.
  const material = holdsMaterial(row.kind) && row.materialIncluded ? (row.includedMaterial?.trim() ?? "") : undefined;
  return {
    id: row.id,
    title: row.title,
    detail: row.detail,
    ...(material !== undefined ? { includedMaterial: material } : {}),
    quantity: row.quantity,
    unit: row.unit,
    unitPrice: f.price,
    amount: f.revenue,
    showPrice,
  };
}

/**
 * Il preventivo come lo vedra' il cliente, calcolato dalle righe del documento.
 * Entrano solo le Voci non interne; le escluse vanno in "Non compreso". Prezzi IVA esclusa:
 * imponibile = somma delle righe prezzate - sconto; IVA arrotondata una sola volta sul totale.
 */
export function buildClientQuote(items: DocItem[], settings: QuoteSettings): ClientQuote {
  const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder);
  const voci = sorted.filter((i) => i.zone === "items");
  const visible = voci.filter((i) => i.visibility === "pdf");
  const ctx = pricingOf(settings);
  const figures = new Map(voci.map((v) => [v.id, rowFigures(v, ctx)]));
  // Manodopera senza ore o giornate: non compare al cliente finche' non ha la quantita' (avviso).
  const missingQuantity = visible.filter((i) => !i.excluded && figures.get(i.id)!.qty === null);
  const included = visible.filter((i) => !i.excluded && figures.get(i.id)!.qty !== null);

  const rawGroups =
    settings.groupMode === "room"
      ? groupByRoom(included).map((g) => ({ key: g.key, label: g.label as string | null, rows: g.items }))
      : settings.groupMode === "kind"
        ? groupByKind(included)
        : included.length > 0
        ? [{ key: ALL_KEY, label: null, rows: included }]
        : [];

  // Note per il cliente: di un ambiente col suo gruppo vanno sotto il titolo, le altre nell'introduzione.
  const clientNotes = sorted.filter((i) => i.zone === "context" && i.visibility === "pdf");
  const groupKeys = new Set(rawGroups.filter((g) => g.label !== null).map((g) => g.key));
  const notesByKey = new Map<string, ClientNote[]>();
  const intro: ClientNote[] = [];
  for (const n of clientNotes) {
    const key = roomKey(n.room);
    const note = { id: n.id, title: n.title, detail: n.detail };
    if (key && groupKeys.has(key)) notesByKey.set(key, [...(notesByKey.get(key) ?? []), note]);
    else intro.push(n.room?.trim() ? { ...note, title: `${n.room.trim()}: ${n.title}` } : note);
  }

  // "Solo totale finale" vale anche con le righe divise: niente prezzi sulle righe ne' totali dei gruppi.
  const finalOnly = settings.groupSettings[ALL_KEY]?.totalOnly ?? false;
  const byGroup = settings.groupSettings[GROUPS_KEY]?.totalOnly ?? false;
  const groups: ClientGroup[] = rawGroups.map((g) => {
    const totalOnly = finalOnly || (settings.groupSettings[g.key]?.totalOnly ?? byGroup);
    const lines = g.rows.map((r) => toLine(r, !totalOnly, ctx));
    const total = round2(lines.reduce((s, l) => s + (l.amount ?? 0), 0));
    return { key: g.key, label: g.label, totalOnly, showTotal: !finalOnly, lines, notes: notesByKey.get(g.key) ?? [], total };
  });

  const subtotal = round2(groups.reduce((s, g) => s + g.total, 0));
  const wanted = settings.discount ?? 0;
  const discount = round2(Math.min(wanted, subtotal));
  const taxable = round2(subtotal - discount);
  const vat = round2((taxable * settings.vatRate) / 100);
  const total = round2(taxable + vat);

  // Cio' che va al cliente (anche la manodopera ancora senza ore): qui il costo d'acquisto deve esserci.
  const going = visible.filter((i) => !i.excluded);
  const titleById = new Map(voci.map((v) => [v.id, v.title]));
  const blockingTasks = sorted
    .filter((t) => t.zone === "tasks" && t.blocksPrice && !t.done && t.linkedItemId && titleById.has(t.linkedItemId))
    .map((t) => ({ id: t.id, title: t.title, itemTitle: titleById.get(t.linkedItemId!)! }));

  return {
    intro,
    groups,
    notIncluded: visible.filter((i) => i.excluded).map((i) => i.title),
    subtotal,
    discount,
    taxable,
    vatRate: settings.vatRate,
    vat,
    total,
    warnings: {
      empty: included.length === 0 && missingQuantity.length === 0,
      unpriced: included.filter((i) => figures.get(i.id)!.price === null && !figures.get(i.id)!.laborKind).map((i) => ({ id: i.id, title: i.title })),
      missingQuantity: missingQuantity.map((i) => ({ id: i.id, title: i.title })),
      missingRate: included.flatMap((i) => {
        const f = figures.get(i.id)!;
        return f.price === null && f.laborKind ? [{ id: i.id, title: i.title, kind: f.laborKind }] : [];
      }),
      blockingTasks,
      internalPriced: voci
        .filter((i) => i.visibility === "internal" && !i.excluded && figures.get(i.id)!.price !== null)
        .map((i) => ({ id: i.id, title: i.title })),
      discountTooHigh: wanted > subtotal,
      missingPurchase: going.filter(needsPurchaseCost).map((i) => ({ id: i.id, title: i.title, material: i.kind === "material" })),
      belowCost: going.filter((i) => isBelowCost(i, figures.get(i.id)!.price)).map((i) => ({ id: i.id, title: i.title })),
    },
  };
}

/** Conti per l'artigiano (mai nel preventivo): imponibile, costi e margine. */
export type InternalTotals = Costs & {
  /** Imponibile dopo lo sconto: lo stesso numero del preventivo. */
  taxable: number;
  discount: number;
  margin: number;
  marginPct: number | null;
};

/**
 * Unica fonte dei totali per scheda del sopralluogo e preventivo: entrano solo le voci che entrano nel preventivo
 * (non escluse, non interne, con la quantita' se sono manodopera), e lo sconto conta.
 */
export function internalTotals(items: DocItem[], quote: ClientQuote, hourlyCost: number | null): InternalTotals {
  // Solo le righe con un importo: una voce ancora da prezzare non ha ricavo, quindi nemmeno il suo costo entra nel margine.
  const included = new Set(quote.groups.flatMap((g) => g.lines.filter((l) => l.amount !== null).map((l) => l.id)));
  const costs = costsOf(
    items.filter((i) => included.has(i.id)),
    hourlyCost,
  );
  const margin = round2(quote.taxable - costs.cost);
  return {
    ...costs,
    taxable: quote.taxable,
    discount: quote.discount,
    margin,
    marginPct: quote.taxable > 0 ? margin / quote.taxable : null,
  };
}

/**
 * Numero di ogni riga come compare nel PDF (1, 2, 3… nell'ordine dei gruppi). Lo stesso numero nella scheda:
 * "la 3" e' la stessa riga per l'artigiano e per il cliente. Interne, escluse e senza quantita' non hanno numero.
 */
export function lineNumbers(quote: Pick<ClientQuote, "groups">): Record<string, number> {
  const out: Record<string, number> = {};
  let n = 0;
  for (const g of quote.groups) for (const l of g.lines) out[l.id] = ++n;
  return out;
}
