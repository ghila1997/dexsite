import { LABOR_UNIT_LABEL, type LaborUnit } from "@/modules/prezzi/pricing";

export const LABOR_TITLE = "Manodopera";

/**
 * La voce Manodopera che nasce con ogni nuovo sopralluogo: a giornate se c'e' la tariffa a giornata, altrimenti a ore, senza quantita'
 * e senza prezzo scritto (prende la tariffa del preventivo). Non toccata: l'AI puo' scriverci le ore dette.
 */
export function laborItem(inspectionId: string, laborUnit: LaborUnit) {
  return {
    inspection_id: inspectionId,
    zone: "items",
    title: LABOR_TITLE,
    unit: LABOR_UNIT_LABEL[laborUnit],
    sort_order: 1000,
    touched: false,
  };
}
