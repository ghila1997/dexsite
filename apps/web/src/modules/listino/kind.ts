import { laborUnitOf } from "@/modules/prezzi/pricing";
import type { IconName } from "@/modules/aspetto/icons";

/**
 * Tipo di voce. Dice cos'e' una voce a colpo d'occhio e in quale costo finisce:
 * - work: lavorazione a misura o a corpo (tinteggio al mq, punto luce), prezzo al cliente;
 * - material: materiale (pittura, piastrelle), prezzo d'acquisto piu' ricarico;
 * - labor: manodopera a ore o a giornate, con le tariffe del profilo;
 * - expense: spese (smaltimento, noleggio, trasferta), al costo, senza ricarico.
 */
export const KINDS = ["work", "material", "labor", "expense"] as const;
export type ItemKind = (typeof KINDS)[number];

/**
 * Come lo legge l'artigiano: cosa c'e' nel prezzo. Lavoro a misura (work) e a tempo (labor) sono tutti e due
 * "Manodopera": li distingue solo il calcolo (prezzo scritto o tariffa), dall'unita'.
 */
export const KIND_LABEL: Record<ItemKind, string> = {
  work: "Manodopera",
  material: "Materiale",
  labor: "Manodopera",
  expense: "Spesa",
};

/** Plurale, per i filtri del listino (manodopera a misura e a tempo insieme). */
export const KIND_PLURAL: Record<ItemKind, string> = {
  work: "Manodopera",
  material: "Materiali",
  labor: "Manodopera",
  expense: "Spese",
};

/** I tipi che si scelgono a mano: la manodopera a misura o a tempo e' una scelta sola. */
export const PICK_KINDS: ItemKind[] = ["work", "material", "expense"];

/** Il tipo per i filtri e le scelte: la manodopera a tempo sta con quella a misura. */
export function pickKind(kind: ItemKind): ItemKind {
  return kind === "labor" ? "work" : kind;
}

/** La parola sulla riga: "Manodopera + materiale" quando il materiale e' compreso. */
export function kindText(kind: ItemKind, materialIncluded: boolean): string {
  return holdsMaterial(kind) && materialIncluded ? "Manodopera + materiale" : KIND_LABEL[kind];
}

/** Oggetti del mestiere: cazzuola, barattolo, orologio, scontrino. */
export const KIND_ICON: Record<ItemKind, IconName> = {
  work: "trowel",
  material: "bucket",
  labor: "clock",
  expense: "receipt",
};

export function toKind(v: unknown): ItemKind | null {
  return typeof v === "string" && (KINDS as readonly string[]).includes(v) ? (v as ItemKind) : null;
}

/**
 * Tipo dedotto dai valori quando non e' stato scelto (righe nate prima dei tipi, righe libere):
 * a ore o a giornate senza acquisto = manodopera; solo acquisto = materiale; il resto lavorazione.
 * Stessa regola della migrazione `20261207210000_item_kind_and_said.sql`.
 */
export function inferKind(row: { unit: string | null; unitPrice: number | null; materialCost: number | null }): ItemKind {
  if (row.materialCost === null && laborUnitOf(row.unit)) return "labor";
  if (row.unitPrice === null && row.materialCost !== null) return "material";
  return "work";
}

/** Una lavorazione (anche a tempo) puo' avere materiale compreso nel prezzo; un materiale o una spesa no. */
export function holdsMaterial(kind: ItemKind | null): boolean {
  return kind === "work" || kind === "labor";
}
