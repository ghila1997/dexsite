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

export const KIND_LABEL: Record<ItemKind, string> = {
  work: "Lavorazione",
  material: "Materiale",
  labor: "Manodopera",
  expense: "Spesa",
};

/** Plurale, per i filtri del listino. */
export const KIND_PLURAL: Record<ItemKind, string> = {
  work: "Lavorazioni",
  material: "Materiali",
  labor: "Manodopera",
  expense: "Spese",
};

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
