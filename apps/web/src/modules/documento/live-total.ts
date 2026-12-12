import { rowFigures } from "@/modules/prezzi/calc";
import { formatEuro, parseDecimal } from "@/modules/prezzi/format";
import { LABOR_UNIT_PER, laborUnitOf, rateFor, type PricingContext } from "@/modules/prezzi/pricing";
import { holdsMaterial, type ItemKind } from "@/modules/listino/kind";
import { laborBucket, laborHours, laborRateOf, workTimeText } from "@/modules/prezzi/labor";
import { perUnit, quantityLabel } from "@/modules/listino/units";

/** I campi del pannello della riga così come sono scritti, prima di salvare. */
export type RowDraft = {
  kind: ItemKind;
  quantity: string;
  unit: string;
  unitPrice: string;
  /** Prezzo d'acquisto (materiale) o costo (spesa); nelle lavorazioni e nella manodopera non fa il prezzo. */
  materialCost: string;
  /** Tempo di lavoro della voce, come scritto ("" = non detto). Facoltativi: le righe senza tempo non li hanno. */
  laborQty?: string;
  laborUnit?: "ore" | "giornate";
  /** "Fornitura e posa": il tempo e' nel prezzo della riga. */
  laborIncluded?: boolean;
  /** Tariffa a ora della posa inclusa, come scritta ("" = quella delle impostazioni). */
  laborRate?: string;
  /** Totale della posa scritto a mano: la tariffa diventa totale / ore. null = calcolato dalla tariffa. */
  laborTotal?: string | null;
  /** Ricarico scritto in questa riga (%); null = ricavato da vendita e acquisto. */
  markup?: string | null;
};

/**
 * La tariffa della posa inclusa nella riga mentre la si scrive: dal totale scritto (totale / ore), dalla tariffa
 * scritta, altrimenti null (vale quella delle impostazioni). undefined = numero non valido.
 */
export function draftLaborRate(d: Pick<RowDraft, "laborRate" | "laborTotal">, hours: number | null): number | null | undefined {
  if (d.laborTotal !== null && d.laborTotal !== undefined) {
    const total = parseDecimal(d.laborTotal);
    if (total === undefined) return undefined;
    if (total === null || !hours) return null;
    return total / hours;
  }
  return parseDecimal(d.laborRate ?? "");
}

export type LiveTotal = {
  /** Il conto della riga da mostrare sotto i campi: "8 ore × 40,00 €/ora = 320,00 €". */
  text: string;
  /** Manca qualcosa per arrivare al totale. */
  missing: boolean;
  /** Cosa mostrare nel prezzo unitario vuoto: la tariffa o il prezzo calcolato. */
  placeholder: string | null;
  /** Il totale della riga, se si arriva a calcolarlo. */
  amount: number | null;
  /** Il conto senza il totale ("8 ore × 40,00 €/ora"), per quando il totale si mostra a parte. */
  formula: string;
};

/** Il conto della riga mentre la si scrive, con le stesse regole del preventivo. */
export function liveTotal(d: RowDraft, pricing: PricingContext): LiveTotal {
  const base = ownTotal(d, pricing);
  const laborQty = parseDecimal(d.laborQty ?? "");
  if (!d.laborIncluded || laborQty === undefined || laborQty === null || laborQty <= 0) return base;
  const quantity = parseDecimal(d.quantity);
  const unitPrice = parseDecimal(d.unitPrice);
  const cost = holdsMaterial(d.kind) ? null : parseDecimal(d.materialCost);
  if (quantity === undefined || unitPrice === undefined || cost === undefined) return base;
  // "Fornitura e posa": al conto della riga si aggiunge il suo tempo alla tariffa.
  const plain = { kind: d.kind, quantity, unit: d.unit.trim() || null, unitPrice, materialCost: cost, laborQty, laborUnit: d.laborUnit ?? "ore", laborIncluded: true };
  if (laborBucket(plain) !== "row") return base;
  // La tariffa della riga, se scritta; altrimenti quella delle impostazioni. Le giornate contano 8 ore.
  const own = draftLaborRate(d, laborHours(plain));
  const row = { ...plain, laborRate: own ?? null };
  const f = rowFigures(row, pricing);
  const rate = laborRateOf(row, pricing);
  const time = `manodopera ${workTimeText(laborHours(row)!)}`;
  if (own === undefined || rate === null) {
    const text = `${base.formula} + manodopera senza tariffa`;
    return { text, formula: text, missing: true, placeholder: base.placeholder, amount: null };
  }
  const posa = `${time} × ${formatEuro(rate)}/ora`;
  if (f.revenue === null) {
    const text = `${base.formula} + ${posa}`;
    return { text, formula: text, missing: true, placeholder: base.placeholder, amount: null };
  }
  const formula = d.kind === "work" && f.price === null ? posa : `${base.formula} + ${posa}`;
  return { text: `${formula} = ${formatEuro(f.revenue)}`, formula, missing: false, placeholder: base.placeholder, amount: f.revenue };
}

/** Il conto della riga senza il tempo di posa. */
function ownTotal(d: RowDraft, pricing: PricingContext): LiveTotal {
  const quantity = parseDecimal(d.quantity);
  const unitPrice = parseDecimal(d.unitPrice);
  const cost = holdsMaterial(d.kind) ? null : parseDecimal(d.materialCost);
  if (quantity === undefined || unitPrice === undefined || cost === undefined) {
    const text = "Scrivi solo numeri (es. 12,50).";
    return { text, formula: text, missing: true, placeholder: null, amount: null };
  }
  const unit = d.unit.trim() || null;
  const f = rowFigures({ kind: d.kind, quantity, unit, unitPrice, materialCost: cost }, pricing);
  // A tempo solo la manodopera: materiale e spesa a ore o a giornate (un noleggio) hanno il loro prezzo per unita'.
  const timed = d.kind === "material" || d.kind === "expense" ? null : laborUnitOf(unit);
  // Nel conto il prezzo dice l'unita': "9,00 €/mq", "40,00 €/ora". Nel campo vuoto no: l'unita' la dice l'etichetta.
  const ratePer = timed && f.source === "rate" ? `/${LABOR_UNIT_PER[timed]}` : "";
  const per = perUnit(unit) || ratePer;
  const each = f.price !== null ? `${formatEuro(f.price)}${per}` : null;
  const placeholder = unitPrice === null && f.price !== null ? `${formatEuro(f.price)}${ratePer}` : null;

  if (timed) {
    if (f.price === null) {
      const rate = rateFor(timed, pricing);
      const text = rate === null ? `Tariffa a ${LABOR_UNIT_PER[timed]} non impostata (Impostazioni › Tariffe e ricarichi): scrivi il prezzo unitario.` : "Scrivi il prezzo unitario.";
      return { text, formula: text, missing: true, placeholder, amount: null };
    }
    if (quantity === null) {
      const text = `${each} · scrivi le ${unit}`;
      return { text, formula: text, missing: true, placeholder, amount: null };
    }
    const qtyText = quantityLabel(quantity, unit) ?? "";
    const formula = `${qtyText} × ${each}`;
    return { text: `${formula} = ${formatEuro(f.revenue!)}`, formula, missing: false, placeholder, amount: f.revenue };
  }

  if (f.price === null) {
    const text =
      d.kind === "material" ? "Scrivi il prezzo d'acquisto o il prezzo unitario." : "Senza prezzo: scrivi il prezzo unitario.";
    return { text, formula: text, missing: true, placeholder, amount: null };
  }
  if (quantity === null) return { text: `A corpo: ${formatEuro(f.price)}`, formula: "A corpo", missing: false, placeholder, amount: f.price };
  const qtyText = quantityLabel(quantity, unit) ?? "";
  const formula = `${qtyText} × ${each}`;
  return { text: `${formula} = ${formatEuro(f.revenue!)}`, formula, missing: false, placeholder, amount: f.revenue };
}
