type PricedRow = {
  zone: string;
  excluded: boolean;
  quantity: number | null;
  unitPrice: number | null;
  materialCost: number | null;
  laborHours: number | null;
};

export type RowFigures = { qty: number; revenue: number | null; materials: number | null; labor: number | null };

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Conti di una riga. Senza quantita' vale 1 (voce a corpo). */
export function rowFigures(row: PricedRow, hourlyCost: number | null): RowFigures {
  const qty = row.quantity ?? 1;
  return {
    qty,
    revenue: row.unitPrice !== null ? round2(qty * row.unitPrice) : null,
    materials: row.materialCost !== null ? round2(qty * row.materialCost) : null,
    labor: row.laborHours !== null && hourlyCost !== null ? round2(qty * row.laborHours * hourlyCost) : null,
  };
}

export type Summary = {
  revenue: number;
  materials: number;
  labor: number;
  cost: number;
  margin: number;
  marginPct: number | null;
  /** Voci di preventivo ancora senza prezzo. */
  unpriced: number;
  /** Ci sono ore ma manca il costo orario: la manodopera non e' conteggiata. */
  missingHourlyCost: boolean;
};

/** Totali delle voci di preventivo non escluse. Visibili solo all'artigiano. */
export function summarize(rows: PricedRow[], hourlyCost: number | null): Summary {
  let revenue = 0;
  let materials = 0;
  let labor = 0;
  let unpriced = 0;
  let missingHourlyCost = false;
  for (const row of rows) {
    if (row.zone !== "items" || row.excluded) continue;
    const f = rowFigures(row, hourlyCost);
    if (f.revenue === null) unpriced++;
    else revenue += f.revenue;
    if (f.materials !== null) materials += f.materials;
    if (f.labor !== null) labor += f.labor;
    if (row.laborHours !== null && hourlyCost === null) missingHourlyCost = true;
  }
  revenue = round2(revenue);
  materials = round2(materials);
  labor = round2(labor);
  const cost = round2(materials + labor);
  const margin = round2(revenue - cost);
  return { revenue, materials, labor, cost, margin, marginPct: revenue > 0 ? margin / revenue : null, unpriced, missingHourlyCost };
}
