import { z } from "zod";
import type { CatalogEntry } from "@/modules/listino/types";
import { findExactMatch } from "@/modules/listino/synonyms";
import { normalizeUnit, sameUnit } from "@/modules/listino/units";
import { KINDS, holdsMaterial, type ItemKind } from "@/modules/listino/kind";
import { laborUnitOf } from "@/modules/prezzi/pricing";
import { generalLaborSum, type LaborRow } from "@/modules/prezzi/labor";
import { canonicalRoom, knownRooms } from "./group";
import type { DocItem, Visibility, Zone } from "./types";

const nullableText = z.string().nullable();

const addSchema = z.object({
  ref: z.string(),
  zone: z.enum(["context", "items", "tasks"]),
  title: z.string(),
  said: nullableText,
  kind: z.enum(KINDS).nullable(),
  detail: nullableText,
  included_material: z.string().nullable().default(null),
  room: nullableText,
  quantity: z.number().nullable(),
  unit: nullableText,
  labor_qty: z.number().nonnegative().nullable().default(null),
  labor_unit: nullableText.default(null),
  supply_only: z.boolean().default(false),
  labor_per_piece: z.boolean().default(false),
  labor_people: z.number().int().positive().nullable().default(null),
  visibility: z.enum(["pdf", "internal"]),
  blocks_price: z.boolean(),
  linked_to: nullableText,
  catalog_item_id: nullableText,
  catalog_guess_id: nullableText,
  spoken_price: z.number().nonnegative().nullable(),
});

const updateSchema = z.object({
  id: z.string(),
  title: nullableText,
  detail: nullableText,
  included_material: z.string().nullable().default(null),
  room: nullableText,
  quantity: z.number().nullable(),
  unit: nullableText,
  labor_qty: z.number().nonnegative().nullable().default(null),
  labor_unit: nullableText.default(null),
  spoken_price: z.number().nonnegative().nullable(),
});

/** Output atteso dall'AI. I campi non previsti (es. prezzi) vengono scartati. */
export const aiOutputSchema = z.object({
  add: z.array(addSchema),
  update: z.array(updateSchema),
  labor_total: z
    .object({
      qty: z.number().nonnegative().nullable(),
      unit: z.string().nullable(),
      price: z.number().nonnegative().nullable().default(null),
      people: z.number().int().positive().nullable().default(null),
      said: z.string().nullable().default(null),
    })
    .nullable()
    .default(null),
});

export type AiOutput = z.infer<typeof aiOutputSchema>;

export function parseAiOutput(raw: unknown): AiOutput {
  return aiOutputSchema.parse(raw);
}

export type LinkTarget = { kind: "existing"; id: string } | { kind: "new"; ref: string };

export type PlannedInsert = {
  ref: string;
  zone: Zone;
  title: string;
  spokenTitle: string | null;
  kind: ItemKind | null;
  detail: string | null;
  includedMaterial: string | null;
  materialIncluded: boolean;
  room: string | null;
  quantity: number | null;
  unit: string | null;
  /** Tempo di lavoro della voce: null = non detto, 0 = sola fornitura. */
  laborQty: number | null;
  laborUnit: "ore" | "giornate" | null;
  visibility: Visibility;
  blocksPrice: boolean;
  linkedTo: LinkTarget | null;
  sourceNoteId: string;
  sortOrder: number;
  catalogItemId: string | null;
  catalogGuessId: string | null;
  unitPrice: number | null;
  materialCost: number | null;
  spokenPrice: number | null;
};

export type PlannedUpdate = {
  id: string;
  patch: {
    title?: string;
    detail?: string;
    includedMaterial?: string | null;
    room?: string;
    quantity?: number | null;
    unit?: string | null;
    laborQty?: number;
    laborUnit?: "ore" | "giornate";
    spokenPrice?: number;
  };
};

/** Il tempo di lavoro dell'insieme detto nel vocale ("per fare tutto"), con le ore delle voci in quel momento. */
export type PlannedLaborTotal = { qty: number | null; unit: "ore" | "giornate" | null; price: number | null; seenHours: number };

export type MergePlan = {
  inserts: PlannedInsert[];
  updates: PlannedUpdate[];
  /** Aggiornamenti dell'AI scartati perche' la riga era stata toccata a mano. */
  skippedTouched: number;
  /** Tempo totale detto nel vocale: sostituisce la manodopera generale. null se non detto. */
  laborTotal: PlannedLaborTotal | null;
};

/** La nota che raccoglie un tempo totale detto ma da calcolare. */
const LABOR_NOTE: AiOutput["add"][number] = {
  ref: "__tempo",
  zone: "context",
  title: "Tempo di lavoro",
  said: null,
  kind: null,
  detail: null,
  included_material: null,
  room: null,
  quantity: null,
  unit: null,
  labor_qty: null,
  labor_unit: null,
  supply_only: false,
  labor_per_piece: false,
  labor_people: null,
  visibility: "internal",
  blocks_price: false,
  linked_to: null,
  catalog_item_id: null,
  catalog_guess_id: null,
  spoken_price: null,
};

/** "ore", "h", "giornate", "gg" -> "ore" | "giornate"; altro -> null. */
export function laborUnitKey(unit: string | null | undefined): "ore" | "giornate" | null {
  const u = laborUnitOf(unit);
  return u === "hour" ? "ore" : u === "day" ? "giornate" : null;
}

/** Una voce "Manodopera" proposta dall'AI: non si crea mai, il suo tempo diventa il tempo totale. */
function isLaborTitle(title: string): boolean {
  return /^mano\s*d['’]?\s*opera\b/i.test(title.trim());
}

/**
 * Il tempo detto per una voce, messo dove va: un tempo finito nella quantita' (ore o giornate di un lavoro o di un
 * materiale) passa nel tempo della voce. Le spese a giornate (un noleggio) e le righe a tempo di prima restano come sono.
 */
function splitTime(a: {
  kind: string | null;
  quantity: number | null;
  unit: string | null;
  labor_qty: number | null;
  labor_unit: string | null;
  supply_only: boolean;
  labor_per_piece?: boolean;
  labor_people?: number | null;
}) {
  let quantity = a.quantity;
  let unit = a.unit;
  let laborQty = a.labor_qty;
  let laborUnit = laborUnitKey(a.labor_unit);
  const timeInQuantity = a.kind !== "expense" && laborUnitKey(a.unit) !== null;
  if (timeInQuantity) {
    if (laborQty === null && laborUnit === null) {
      laborQty = quantity;
      laborUnit = laborUnitKey(a.unit);
    }
    quantity = null;
    unit = null;
  }
  if (a.supply_only) return { quantity, unit, laborQty: 0, laborUnit: null };
  // Tempo detto a pezzo ("mezz'ora l'una"): il conto lo fa l'app, non l'AI.
  if (a.labor_per_piece && laborQty !== null && quantity !== null && quantity > 0) laborQty = Math.round(laborQty * quantity * 100) / 100;
  if (laborQty !== null && laborQty > 0 && laborUnit === null) laborUnit = "ore";
  // Piu' persone ("tre giorni in due"): il tempo di tutte le persone, e il conto resta scritto nel dettaglio.
  const crew = withPeople(laborQty, laborUnit, a.labor_people);
  return { quantity, unit, laborQty: crew.qty, laborUnit, peopleNote: crew.note };
}

/** Tempo detto con piu' persone: durata × persone, e la nota "3 giornate × 2 persone". */
function withPeople(qty: number | null, unit: "ore" | "giornate" | null, people: number | null | undefined): { qty: number | null; note: string | null } {
  if (qty === null || qty <= 0 || !people || people < 2) return { qty, note: null };
  const said = `${String(qty).replace(".", ",")} ${unit === "giornate" ? (qty === 1 ? "giornata" : "giornate") : qty === 1 ? "ora" : "ore"}`;
  return { qty: Math.round(qty * people * 100) / 100, note: `${said} × ${people} persone` };
}

const MAX_ADDS_PER_NOTE = 40;
const SORT_STEP = 1000;

function norm(s: string | null | undefined): string {
  return (s ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function rowKey(zone: string, title: string, room: string | null): string {
  return `${zone}|${norm(title)}|${norm(room)}`;
}

/** Chiave di una voce eliminata a mano: zona e titolo (l'ambiente no, l'AI puo' dirlo in modo diverso). */
export function removedKey(zone: string, title: string): string {
  return `${zone}|${norm(title)}`.slice(0, 400);
}

/** Parole che dicono solo "c'e' il materiale", senza dire quale: accendono "con materiale" senza nota. */
const GENERIC_MATERIAL = new Set(["compreso", "incluso", "materiale", "materiale compreso", "materiale incluso", "materiali", "materiali compresi", "si", "sì"]);

/** Il testo detto dall'AI: null se dice solo che il materiale c'e'. */
export function materialNote(said: string | null | undefined): string | null {
  const t = said?.trim().slice(0, 200) ?? "";
  if (!t || GENERIC_MATERIAL.has(t.toLowerCase().replace(/[.!]+$/, ""))) return null;
  return t;
}

/**
 * "Con materiale" e la nota su quale: quello detto nel vocale vale piu' del predefinito del listino.
 * Un materiale o una spesa non comprendono materiale.
 */
export function materialOf(
  kind: ItemKind | null,
  said: string | null,
  entry: CatalogEntry | undefined,
): { included: boolean; note: string | null } {
  if (!holdsMaterial(kind)) return { included: false, note: null };
  if (said?.trim()) return { included: true, note: materialNote(said) };
  if (entry?.materialIncluded) return { included: true, note: entry.includedMaterial?.trim() || null };
  return { included: false, note: null };
}

/**
 * Trasforma l'output dell'AI in un piano di modifiche al documento, senza distruggere
 * il lavoro dell'utente: le righe toccate a mano non si aggiornano, i duplicati non si
 * aggiungono, quelle eliminate a mano non si ricreano, i collegamenti sconosciuti si scartano.
 */
export function planMerge(
  existing: DocItem[],
  ai: AiOutput,
  noteId: string,
  catalog: CatalogEntry[] = [],
  removed: string[] = [],
): MergePlan {
  const gone = new Set(removed);
  const byId = new Map(existing.map((i) => [i.id, i]));
  const catalogById = new Map(catalog.map((c) => [c.id, c]));
  const rooms = knownRooms(existing);
  const seen = new Set(existing.map((i) => rowKey(i.zone, i.title, i.room)));
  const nextSort = new Map<Zone, number>();
  for (const zone of ["context", "items", "tasks"] as const) {
    const max = existing.filter((i) => i.zone === zone).reduce((m, i) => Math.max(m, i.sortOrder), 0);
    nextSort.set(zone, max);
  }

  // 1) righe nuove valide (con titolo, non duplicate, entro il limite)
  const accepted: typeof ai.add = [];
  // Riga gia' presente riproposta dall'AI con qualcosa di nuovo (es. le misure): quello detto va nel suo dettaglio,
  // senza toccare quantita' e prezzo. Prima veniva scartata in silenzio e il vocale sembrava non aver fatto niente.
  const existingByKey = new Map(existing.map((i) => [rowKey(i.zone, i.title, i.room), i]));
  const saidAgain = new Map<string, string[]>();
  // Il tempo dell'insieme: detto come tale, o (se l'AI sbaglia) come voce "Manodopera", che non si crea mai.
  // Detta anche come prezzo ("per la manodopera 150 euro"): vale come totale in euro.
  let totalSaid: { qty: number | null; unit: "ore" | "giornate" | null; price: number | null } | null = null;
  const lt = ai.labor_total;
  if (lt && lt.price !== null && lt.price > 0) totalSaid = { qty: null, unit: null, price: lt.price };
  else if (lt && lt.qty !== null && laborUnitKey(lt.unit))
    totalSaid = { qty: withPeople(lt.qty, laborUnitKey(lt.unit), lt.people).qty, unit: laborUnitKey(lt.unit)!, price: null };
  // Tempo dell'insieme che richiede un conto (una settimana, "tre giorni in due"): niente numero inventato, le parole
  // dette diventano una nota per l'artigiano, che scrivera' il totale.
  const adds =
    lt && lt.qty === null && lt.price === null && lt.said?.trim()
      ? [...ai.add, { ...LABOR_NOTE, ref: "__tempo", detail: lt.said.trim().slice(0, 200) }]
      : ai.add;
  for (const add of adds) {
    if (accepted.length >= MAX_ADDS_PER_NOTE) break;
    const title = add.title.trim();
    if (!title) continue;
    if (add.zone === "items" && isLaborTitle(title)) {
      const t = splitTime(add);
      if (!totalSaid && t.laborQty !== null && t.laborQty > 0 && t.laborUnit) totalSaid = { qty: t.laborQty, unit: t.laborUnit, price: null };
      continue;
    }
    const room = canonicalRoom(rooms, add.room);
    const key = rowKey(add.zone, title, room);
    if (gone.has(removedKey(add.zone, title))) continue;
    if (seen.has(key)) {
      const row = existingByKey.get(key);
      const text = [add.detail?.trim(), add.quantity !== null ? `${String(add.quantity).replace(".", ",")} ${add.unit?.trim() ?? ""}`.trim() : null]
        .filter(Boolean)
        .join(", ");
      if (row && !row.touched && row.zone !== "tasks" && text) saidAgain.set(row.id, [...(saidAgain.get(row.id) ?? []), text]);
      continue;
    }
    seen.add(key);
    accepted.push({ ...add, title, room });
  }
  const newRefs = new Set(accepted.map((a) => a.ref));

  const inserts: PlannedInsert[] = accepted.map((a) => {
    let linkedTo: LinkTarget | null = null;
    if (a.linked_to?.startsWith("new:")) {
      const ref = a.linked_to.slice(4);
      if (newRefs.has(ref) && ref !== a.ref) linkedTo = { kind: "new", ref };
    } else if (a.linked_to && byId.has(a.linked_to)) {
      linkedTo = { kind: "existing", id: a.linked_to };
    }
    const sortOrder = (nextSort.get(a.zone) ?? 0) + SORT_STEP;
    nextSort.set(a.zone, sortOrder);
    // Abbinata al listino: i valori si COPIANO (se il listino cambia, il documento no).
    // 1) abbinamento certo dell'AI, 2) altrimenti nome o sinonimo identico (deciso dal codice).
    const found =
      a.zone !== "items"
        ? undefined
        : ((a.catalog_item_id ? catalogById.get(a.catalog_item_id) : undefined) ?? findExactMatch(catalog, a.title));
    // Il tempo va nel tempo della voce, mai nella quantita' (che resta pezzi o misura).
    const time = a.zone === "items" ? splitTime(a) : { quantity: a.quantity, unit: a.unit, laborQty: null, laborUnit: null };
    // Unita' diverse (es. "50 mq" con una voce al litro): mai abbinamento certo, solo un suggerimento da confermare,
    // altrimenti il prezzo verrebbe calcolato sull'unita' sbagliata.
    const entry = found && sameUnit(time.unit, found.unit) ? found : undefined;
    // Suggerimento incerto: solo se non c'e' gia' un abbinamento certo e la voce esiste.
    const guess =
      !entry && a.zone === "items" ? (found ?? (a.catalog_guess_id ? catalogById.get(a.catalog_guess_id) : undefined)) : undefined;
    // Solo unita' della lista (anche se l'AI scrivesse "sacchi" o "Mq"); sconosciuta = nessuna.
    const unit = normalizeUnit(time.unit) ?? normalizeUnit(entry?.unit) ?? null;
    const said = a.said?.trim().slice(0, 200) || null;
    // Il tipo: dal listino se abbinata, altrimenti quello proposto dall'AI (nel dubbio lavorazione). Una spesa a giornate
    // (un noleggio) resta spesa; le voci nuove non sono mai manodopera a tempo: il tempo sta nel tempo della voce.
    const kind: ItemKind | null =
      a.zone !== "items" ? null : (entry?.kind ?? (a.kind === "material" || a.kind === "expense" ? a.kind : laborUnitOf(unit) ? "labor" : "work"));
    const material = materialOf(kind, a.included_material, entry);
    return {
      ref: a.ref,
      zone: a.zone,
      title: a.title,
      // Le parole dette restano solo per le voci abbinate al listino e se diverse dal titolo:
      // servono a vedere se l'abbinamento e' giusto.
      spokenTitle: entry && said && norm(said) !== norm(a.title) ? said : null,
      // Il tipo: dal listino se abbinata, a tempo se a ore o a giornate, altrimenti quello proposto dall'AI.
      kind,
      detail: [a.detail?.trim(), "peopleNote" in time ? time.peopleNote : null].filter(Boolean).join(" · ") || null,
      includedMaterial: material.note,
      materialIncluded: material.included,
      room: a.room?.trim() || null,
      quantity: time.quantity,
      unit,
      laborQty: kind === "expense" || kind === "labor" ? null : time.laborQty,
      laborUnit: kind === "expense" || kind === "labor" ? null : time.laborUnit,
      // Le note (context) nascono private: al cliente le manda solo l'artigiano, con un tocco.
      visibility: a.zone === "context" ? "internal" : a.visibility,
      blocksPrice: a.zone === "tasks" && a.blocks_price && linkedTo !== null,
      linkedTo,
      sourceNoteId: noteId,
      sortOrder,
      catalogItemId: entry?.id ?? null,
      catalogGuessId: guess?.id ?? null,
      unitPrice: entry?.price ?? null,
      materialCost: entry?.materialCost ?? null,
      spokenPrice: a.spoken_price,
    };
  });

  // 2) aggiornamenti: solo righe esistenti e non toccate, solo campi forniti
  const updates: PlannedUpdate[] = [];
  let skippedTouched = 0;
  for (const u of ai.update) {
    const row = byId.get(u.id);
    if (!row) continue;
    if (row.touched) {
      skippedTouched++;
      continue;
    }
    const patch: PlannedUpdate["patch"] = {};
    if (u.title && u.title.trim()) patch.title = u.title.trim();
    if (u.detail && u.detail.trim()) patch.detail = u.detail.trim();
    if (u.included_material && u.included_material.trim() && row.zone === "items" && holdsMaterial(row.kind))
      patch.includedMaterial = materialNote(u.included_material);
    if (u.room && u.room.trim()) patch.room = canonicalRoom(rooms, u.room) ?? undefined;
    // Il tempo detto per una voce va nel suo tempo, anche se l'AI lo scrive come quantita' (tranne spese e righe a tempo
    // di prima, dove ore e giornate sono la quantita').
    const timeRow = row.zone === "items" && row.kind !== "expense" && row.kind !== "labor";
    let laborQty = u.labor_qty;
    let laborUnit = laborUnitKey(u.labor_unit);
    let quantity = u.quantity;
    let qtyUnit = u.unit;
    if (timeRow && laborUnitKey(u.unit)) {
      if (laborQty === null) {
        laborQty = quantity;
        laborUnit = laborUnitKey(u.unit);
      }
      quantity = null;
      qtyUnit = null;
    }
    if (timeRow && laborQty !== null) {
      patch.laborQty = laborQty;
      patch.laborUnit = laborUnit ?? laborUnitKey(row.laborUnit) ?? "ore";
    }
    // Una quantita' in un'altra unita' (i litri della pittura su una tinteggiatura a mq) non tocca mai la riga:
    // cambierebbe il prezzo con un numero che non c'entra.
    const otherUnit = !!(qtyUnit?.trim() && row.unit && !sameUnit(qtyUnit, row.unit));
    if (!otherUnit) {
      if (quantity !== null) patch.quantity = quantity;
      const unit = normalizeUnit(qtyUnit);
      if (unit) patch.unit = unit;
    }
    if (u.spoken_price !== null) patch.spokenPrice = u.spoken_price;
    if (Object.keys(patch).length > 0) updates.push({ id: u.id, patch });
  }

  // 3) quanto ridetto su righe gia' presenti: in coda al dettaglio, se non c'e' gia'
  for (const [id, texts] of saidAgain) {
    const row = byId.get(id);
    if (!row) continue;
    const current = updates.find((u) => u.id === id);
    const base = current?.patch.detail ?? row.detail ?? "";
    const extra = texts.filter((t) => !norm(base).includes(norm(t)));
    if (extra.length === 0) continue;
    const detail = [base, ...extra].filter(Boolean).join("; ").slice(0, 500);
    if (current) current.patch.detail = detail;
    else updates.push({ id, patch: { detail } });
  }

  // 4) tempo dell'insieme: con le ore delle voci come saranno dopo questo vocale, per avvisare quando ne arrivano altre
  let laborTotal: PlannedLaborTotal | null = null;
  if (totalSaid) {
    const after: LaborRow[] = [
      ...existing
        .filter((i) => i.zone === "items" && i.visibility === "pdf" && !i.excluded)
        .map((i) => {
          const p = updates.find((u) => u.id === i.id)?.patch;
          return p?.laborQty !== undefined ? { ...i, laborQty: p.laborQty, laborUnit: p.laborUnit ?? i.laborUnit } : i;
        }),
      ...inserts.filter((i) => i.zone === "items" && i.visibility === "pdf" && i.kind !== null).map((i) => ({ ...i, kind: i.kind! })),
    ];
    laborTotal = { ...totalSaid, seenHours: generalLaborSum(after) };
  }

  return { inserts, updates, skippedTouched, laborTotal };
}
