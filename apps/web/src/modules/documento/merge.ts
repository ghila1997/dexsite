import { z } from "zod";
import type { CatalogEntry } from "@/modules/listino/types";
import { findExactMatch } from "@/modules/listino/synonyms";
import { normalizeUnit, sameUnit } from "@/modules/listino/units";
import { KINDS, holdsMaterial, type ItemKind } from "@/modules/listino/kind";
import { laborUnitOf } from "@/modules/prezzi/pricing";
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
  spoken_price: z.number().nonnegative().nullable(),
});

/** Output atteso dall'AI. I campi non previsti (es. prezzi) vengono scartati. */
export const aiOutputSchema = z.object({
  add: z.array(addSchema),
  update: z.array(updateSchema),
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
  patch: { title?: string; detail?: string; includedMaterial?: string | null; room?: string; quantity?: number; unit?: string; spokenPrice?: number };
};

export type MergePlan = {
  inserts: PlannedInsert[];
  updates: PlannedUpdate[];
  /** Aggiornamenti dell'AI scartati perche' la riga era stata toccata a mano. */
  skippedTouched: number;
};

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
  for (const add of ai.add) {
    if (accepted.length >= MAX_ADDS_PER_NOTE) break;
    const title = add.title.trim();
    if (!title) continue;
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
    // Unita' diverse (es. "50 mq" con una voce al litro): mai abbinamento certo, solo un suggerimento da confermare,
    // altrimenti il prezzo verrebbe calcolato sull'unita' sbagliata.
    const entry = found && sameUnit(a.unit, found.unit) ? found : undefined;
    // Suggerimento incerto: solo se non c'e' gia' un abbinamento certo e la voce esiste.
    const guess =
      !entry && a.zone === "items" ? (found ?? (a.catalog_guess_id ? catalogById.get(a.catalog_guess_id) : undefined)) : undefined;
    // Solo unita' della lista (anche se l'AI scrivesse "sacchi" o "Mq"); sconosciuta = nessuna.
    const unit = normalizeUnit(a.unit) ?? normalizeUnit(entry?.unit) ?? null;
    const said = a.said?.trim().slice(0, 200) || null;
    // Materiale e spesa restano tali anche a ore o a giornate (un noleggio): non diventano manodopera a tariffa.
    const kind: ItemKind | null =
      a.zone !== "items"
        ? null
        : (entry?.kind ?? (a.kind === "material" || a.kind === "expense" ? a.kind : laborUnitOf(unit) ? "labor" : (a.kind ?? "work")));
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
      detail: a.detail?.trim() || null,
      includedMaterial: material.note,
      materialIncluded: material.included,
      room: a.room?.trim() || null,
      quantity: a.quantity,
      unit,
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
    // Una quantita' in un'altra unita' (i litri della pittura su una tinteggiatura a mq) non tocca mai la riga:
    // cambierebbe il prezzo con un numero che non c'entra.
    const otherUnit = !!(u.unit?.trim() && row.unit && !sameUnit(u.unit, row.unit));
    if (!otherUnit) {
      if (u.quantity !== null) patch.quantity = u.quantity;
      const unit = normalizeUnit(u.unit);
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

  return { inserts, updates, skippedTouched };
}
