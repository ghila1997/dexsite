import { z } from "zod";
import { groupByRoom, roomKey } from "@/modules/documento/group";
import type { DocItem } from "@/modules/documento/types";
import { holdsMaterial, pickKind, type ItemKind } from "@/modules/listino/kind";
import { costsOf, rowFigures, type Costs } from "@/modules/prezzi/calc";
import {
  generalLaborSum,
  isManualTotal,
  laborAddedSince,
  laborBucket,
  laborHoursForCost,
  laborLines,
  laborTimeUnit,
  needsLaborTime,
  type LaborLine,
  type LaborTotal,
} from "@/modules/prezzi/labor";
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

/** La dicitura per il cliente di una voce con il tempo dentro il prezzo. */
export function laborNoteOf(row: Pick<DocItem, "kind">): string {
  return row.kind === "material" ? "Fornitura e posa in opera" : "Manodopera compresa";
}

function toLine(row: DocItem, showPrice: boolean, ctx: PricingContext): ClientLine {
  const f = rowFigures(row, ctx);
  // "" = materiale compreso senza dire quale.
  const material = holdsMaterial(row.kind) && row.materialIncluded ? (row.includedMaterial?.trim() ?? "") : undefined;
  // "Fornitura e posa": l'importo comprende il tempo, quindi il prezzo unitario del solo materiale non si mostra.
  const withLabor = laborBucket(row) === "row";
  return {
    id: row.id,
    title: row.title,
    detail: row.detail,
    ...(material !== undefined ? { includedMaterial: material } : {}),
    quantity: row.quantity,
    unit: row.unit,
    unitPrice: withLabor ? null : f.price,
    amount: f.revenue,
    showPrice,
    ...(withLabor ? { laborNote: laborNoteOf(row) } : {}),
  };
}

/** Titolo della riga "Manodopera" calcolata. */
export const LABOR_TITLE = "Manodopera";
/** Chiave del gruppo della manodopera scritta a mano quando le righe sono divise per ambiente. */
export const LABOR_GROUP_KEY = "manodopera";

function laborLine(l: LaborLine, key: string, showPrice: boolean): ClientLine {
  return {
    id: `manodopera:${key}:${l.unit ?? "corpo"}`,
    title: LABOR_TITLE,
    detail: null,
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
  // Manodopera senza ore o giornate: non compare al cliente finche' non ha la quantita' (avviso).
  const missingQuantity = visible.filter((i) => !i.excluded && figures.get(i.id)!.qty === null);
  const included = visible.filter((i) => !i.excluded && figures.get(i.id)!.qty !== null);

  const manual = isManualTotal(laborTotal);
  type RawGroup = { key: string; label: string | null; rows: DocItem[]; labor: LaborLine[] };
  const rawGroups: RawGroup[] = (
    settings.groupMode === "room"
      ? groupByRoom(included).map((g) => ({ key: g.key, label: g.label as string | null, rows: g.items }))
      : settings.groupMode === "kind"
        ? groupByKind(included)
        : included.length > 0
        ? [{ key: ALL_KEY, label: null, rows: included }]
        : []
  ).map((g) => ({ ...g, labor: [] }));

  // La riga "Manodopera": la somma dei tempi delle voci (o il totale scritto). Dove va: in fondo all'elenco; con le
  // righe divise per tipo nei Lavori; per ambiente in ogni ambiente la sua (il totale scritto non si divide: gruppo a parte).
  const allLabor = laborLines(included, laborTotal, ctx);
  if (allLabor.length > 0) {
    if (settings.groupMode === "room") {
      if (manual) rawGroups.push({ key: LABOR_GROUP_KEY, label: LABOR_TITLE, rows: [], labor: allLabor });
      else for (const g of rawGroups) g.labor = laborLines(g.rows, null, ctx);
    } else {
      const key = settings.groupMode === "kind" ? KIND_GROUPS[0].key : ALL_KEY;
      const label = settings.groupMode === "kind" ? KIND_GROUPS[0].label : null;
      const target = rawGroups.find((g) => g.key === key);
      if (target) target.labor = allLabor;
      else rawGroups.unshift({ key, label, rows: [], labor: allLabor });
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
    const lines = [...g.rows.map((r) => toLine(r, !totalOnly, ctx)), ...g.labor.map((l) => laborLine(l, g.key, !totalOnly))];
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
      // Una lavorazione senza prezzo proprio ma con il suo tempo si paga con la manodopera: non e' "senza prezzo".
      unpriced: included
        .filter((i) => {
          const f = figures.get(i.id)!;
          if (f.laborKind) return false;
          if (f.price === null && i.kind === "work" && ["general", "row"].includes(laborBucket(i))) return false;
          return f.price === null;
        })
        .map((i) => ({ id: i.id, title: i.title })),
      missingQuantity: missingQuantity.map((i) => ({ id: i.id, title: i.title })),
      missingRate: [
        ...included.flatMap((i) => {
          const f = figures.get(i.id)!;
          if (f.price === null && f.laborKind) return [{ id: i.id, title: i.title, kind: f.laborKind }];
          if (f.laborRateMissing) return [{ id: i.id, title: i.title, kind: laborTimeUnit(i) }];
          return [];
        }),
        ...allLabor.filter((l) => l.amount === null && l.laborUnit).map((l) => ({ id: LABOR_GROUP_KEY, title: LABOR_TITLE, kind: l.laborUnit! })),
      ],
      blockingTasks,
      internalPriced: voci
        .filter((i) => i.visibility === "internal" && !i.excluded && figures.get(i.id)!.price !== null)
        .map((i) => ({ id: i.id, title: i.title })),
      discountTooHigh: wanted > subtotal,
      missingPurchase: going.filter(needsPurchaseCost).map((i) => ({ id: i.id, title: i.title, material: i.kind === "material" })),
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
  const sum = generalLaborSum(included);
  const anyTime =
    manual ||
    sum.hours + sum.days > 0 ||
    included.some((i) => laborBucket(i) === "row" || laborBucket(i) === "priced" || rowFiguresLabor(i));
  return {
    laborMissing: anyTime ? missing.map((i) => ({ id: i.id, title: i.title })) : [],
    noLabor: !anyTime && missing.length > 0,
    laborAdded: laborAddedSince(included, laborTotal),
    includedNoTime: included
      .filter((i) => i.laborIncluded && laborBucket(i) !== "row" && i.kind !== "expense")
      .map((i) => ({ id: i.id, title: i.title })),
  };
}

/** Riga di manodopera a tempo di prima (si paga da sola): conta come tempo presente. */
function rowFiguresLabor(row: DocItem): boolean {
  return laborBucket(row) === "none" && row.kind === "labor" && row.quantity !== null && row.quantity > 0;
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
