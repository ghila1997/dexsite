/**
 * "Aggiorna anche nel listino" dalla modifica di una riga: il listino prende prezzo d'acquisto, prezzo di vendita
 * e unita' come sono sulla riga. Un campo vuoto sulla riga svuota anche il listino (resta "come qui").
 * Nome e sinonimi non si toccano. Le altre righe gia' prezzate non cambiano (i valori sono copie).
 */
export function catalogPatchFromRow(row: { unitPrice: number | null; materialCost: number | null; unit: string | null }) {
  return { price: row.unitPrice, material_cost: row.materialCost, unit: row.unit };
}
