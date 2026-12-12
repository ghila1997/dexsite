import { z } from "zod";
import { groupByRoom, roomKey } from "@/modules/documento/group";
import type { DocItem } from "@/modules/documento/types";
import { costsOf, rowFigures, type Costs } from "@/modules/prezzi/calc";
import {
  generalLaborSum,
  isManualTotal,
  laborAddedSince,
  laborBucket,
  laborHoursForCost,
  laborLine as laborLineOf,
  workDaysNote,
  needsLaborTime,
  type LaborLine,
  type LaborTotal,
} from "@/modules/prezzi/labor";
import { isBelowCost, round2, type PricingContext } from "@/modules/prezzi/pricing";
import type { ClientGroup, ClientLine, ClientNote, ClientQuote, GroupSettings, QuoteSettings } from "./types";

export function pricingOf(s: Pick<QuoteSettings, "markup" | "hourlyRate" | "rounding">): PricingContext {
  return { markup: s.markup, hourlyRate: s.hourlyRate, rounding: s.rounding };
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

/** La dicitura per il cliente di una voce con la manodopera dentro il prezzo. */
export const LABOR_NOTE = "Fornitura e posa in opera";

function toLine(row: DocItem, showPrice: boolean, ctx: PricingContext): ClientLine {
  const f = rowFigures(row, ctx);
  // Manodopera inclusa: l'importo comprende il tempo, quindi il prezzo unitario del solo materiale non si mostra.
  const withLabor = laborBucket(row) === "row";
  return {
    id: row.id,
    title: row.title,
    detail: row.detail,
    quantity: row.quantity,
    unit: row.unit,
    unitPrice: withLabor ? null : f.price,
    amount: f.revenue,
    showPrice,
    ...(withLabor ? { laborNote: LABOR_NOTE } : {}),
  };
}

/** Titolo della riga "Manodopera" calcolata. */
export const LABOR_TITLE = "Manodopera";
/** Chiave del gruppo della manodopera scritta a mano quando le righe sono divise per ambiente. */
export const LABOR_GROUP_KEY = "manodopera";

function laborLine(l: LaborLine, key: string, showPrice: boolean): ClientLine {
  return {
    id: `manodopera:${key}`,
    title: LABOR_TITLE,
    detail: l.qty !== null ? workDaysNote(l.qty) : null,
    quantity: l.qty,
    unit: l.unit,
    unitPrice: l.unitPrice,
    amount: l.amount,
    showPrice,
    labor: true,
  };
}

/**
 * Il preventivo come lo vedra' il cliente, calcolato dalle righe del documento.
 * Entrano solo le Voci non interne; le escluse vanno in "Non compreso". Prezzi IVA esclusa:
 * imponibile = somma delle righe prezzate - sconto; IVA arrotondata una sola volta sul totale.
 */
export function buildClientQuote(items: DocItem[], settings: QuoteSettings, laborTotal: LaborTotal | null = null): ClientQuote {
  const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder);
  const voci = sorted.filter((i) => i.zone === "items");
  const visible = voci.filter((i) => i.visibility === "pdf");
  const ctx = pricingOf(settings);
  const figures = new Map(voci.map((v) => [v.id, rowFigures(v, ctx)]));
  const included = visible.filter((i) => !i.excluded);

  const manual = isManualTotal(laborTotal);
  type RawGroup = { key: string; label: string | null; rows: DocItem[]; labor: LaborLine | null };
  const rawGroups: RawGroup[] = (
    settings.groupMode === "room"
      ? groupByRoom(included).map((g) => ({ key: g.key, label: g.label as string | null, rows: g.items }))
      : included.length > 0
        ? [{ key: ALL_KEY, label: null, rows: included }]
        : []
  ).map((g) => ({ ...g, labor: null }));

  // La riga "Manodopera": la somma dei tempi delle voci (o il totale scritto). Dove va: in fondo all'elenco; per
  // ambiente in ogni ambiente la sua (il totale scritto non si divide: gruppo a parte).
  const allLabor = laborLineOf(included, laborTotal, ctx);
  if (allLabor) {
    if (settings.groupMode === "room") {
      if (manual) rawGroups.push({ key: LABOR_GROUP_KEY, label: LABOR_TITLE, rows: [], labor: allLabor });
      else for (const g of rawGroups) g.labor = laborLineOf(g.rows, null, ctx);
    } else {
      const target = rawGroups.find((g) => g.key === ALL_KEY);
      if (target) target.labor = allLabor;
      else rawGroups.unshift({ key: ALL_KEY, label: null, rows: [], labor: allLabor });
    }
  }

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
    const lines = [...g.rows.map((r) => toLine(r, !totalOnly, ctx)), ...(g.labor ? [laborLine(g.labor, g.key, !totalOnly)] : [])];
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
      empty: included.length === 0,
      // Una voce senza prezzo proprio ma con il suo tempo si paga con la manodopera (a parte o inclusa): non e' "senza prezzo".
      unpriced: included
        .filter((i) => figures.get(i.id)!.price === null && !["general", "row"].includes(laborBucket(i)))
        .map((i) => ({ id: i.id, title: i.title })),
      missingRate: [
        ...included.filter((i) => figures.get(i.id)!.laborRateMissing).map((i) => ({ id: i.id, title: i.title })),
        ...(allLabor && allLabor.amount === null ? [{ id: LABOR_GROUP_KEY, title: LABOR_TITLE }] : []),
      ],
      blockingTasks,
      internalPriced: voci
        .filter((i) => i.visibility === "internal" && !i.excluded && figures.get(i.id)!.price !== null)
        .map((i) => ({ id: i.id, title: i.title })),
      discountTooHigh: wanted > subtotal,
      belowCost: going.filter((i) => isBelowCost(i, figures.get(i.id)!.price)).map((i) => ({ id: i.id, title: i.title })),
      ...laborWarnings(included, laborTotal),
    },
    laborCostHours: laborHoursForCost(included, laborTotal, ctx.hourlyRate),
  };
}

/**
 * Avvisi sulla manodopera calcolata (non bloccano):
 * - voci senza tempo con la manodopera generale automatica (forse dimenticato), o nessun tempo da nessuna parte;
 * - ore arrivate dopo che il totale e' stato scritto a mano;
 * - "Fornitura e posa" senza tempo (la posa non e' nel prezzo).
 */
export function laborWarnings(
  included: DocItem[],
  laborTotal: LaborTotal | null,
): Pick<ClientQuote["warnings"], "laborMissing" | "noLabor" | "laborAdded" | "includedNoTime"> {
  const manual = isManualTotal(laborTotal);
  const missing = manual ? [] : included.filter(needsLaborTime).filter((i) => !i.laborIncluded);
  const anyTime = manual || generalLaborSum(included) > 0 || included.some((i) => laborBucket(i) === "row" || laborBucket(i) === "priced");
  return {
    laborMissing: anyTime ? missing.map((i) => ({ id: i.id, title: i.title })) : [],
    noLabor: !anyTime && missing.length > 0,
    laborAdded: laborAddedSince(included, laborTotal),
    includedNoTime: included
      .filter((i) => i.laborIncluded && laborBucket(i) === "none" && (i.finalPrice === null || i.finalPrice === undefined))
      .map((i) => ({ id: i.id, title: i.title })),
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
    quote.laborCostHours === undefined ? 0 : quote.laborCostHours,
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
