import { round2 } from "@/modules/prezzi/pricing";

/**
 * Il materiale dentro una manodopera si scrive in totale ("2 secchi da 40 = 80 €"), come lo pensa l'artigiano,
 * e si salva per unita' (80 € / 30 mq), come gli altri costi: cosi' se la quantita' cambia il costo la segue.
 * Senza quantita' una voce a misura vale 1 (a corpo); a ore o a giornate serve la quantita' per dividere.
 */
export function materialPerUnit(total: number | null, quantity: number | null, timed: boolean): number | null | "need_quantity" {
  if (total === null) return null;
  if (quantity === null || quantity <= 0) return timed ? "need_quantity" : total;
  return total / quantity;
}

/** Il totale da mostrare nel campo: il costo per unita' per la quantita'. */
export function materialTotal(perUnit: number | null, quantity: number | null): number | null {
  if (perUnit === null) return null;
  return round2(perUnit * (quantity !== null && quantity > 0 ? quantity : 1));
}
