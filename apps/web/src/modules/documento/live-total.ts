import { rowFigures } from "@/modules/prezzi/calc";
import { formatEuro, parseDecimal } from "@/modules/prezzi/format";
import { type PricingContext } from "@/modules/prezzi/pricing";
import { laborBucket, laborHours, laborRateOf, workTimeText } from "@/modules/prezzi/labor";
import { perUnit, quantityLabel } from "@/modules/listino/units";

/** I campi del pannello della voce così come sono scritti, prima di salvare. */
export type RowDraft = {
  quantity: string;
  unit: string;
  /** Vendita per unita'. */
  unitPrice: string;
  /** Acquisto per unita' (facoltativo). */
  materialCost: string;
  /** Tempo di lavoro della voce, come scritto ("" = non detto). */
  laborQty?: string;
  laborUnit?: "ore" | "giornate";
  /** Manodopera "Inclusa": il tempo e' nel prezzo della voce. */
  laborIncluded?: boolean;
  /** Tariffa a ora della manodopera inclusa, come scritta ("" = quella delle impostazioni). */
  laborRate?: string;
  /** Importo della manodopera inclusa scritto a mano: la tariffa diventa importo / ore. null = dalla tariffa. */
  laborTotal?: string | null;
  /** Ricarico scritto in questa voce (%); null = ricavato da vendita e acquisto. */
  markup?: string | null;
  /** Totale della voce scritto a mano, tutto compreso; null = calcolato. */
  total?: string | null;
};

/**
 * La tariffa della manodopera inclusa mentre la si scrive: dall'importo scritto (importo / ore), dalla tariffa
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

/**
 * Il prezzo finale per unita' dal totale della voce scritto a mano: totale / quantita' (senza quantita' = a corpo).
 * null = nessun totale scritto; undefined = numero non valido.
 */
export function draftFinalPrice(d: Pick<RowDraft, "total" | "quantity">): number | null | undefined {
  if (d.total === null || d.total === undefined) return null;
  const total = parseDecimal(d.total);
  const qty = parseDecimal(d.quantity);
  if (total === undefined || qty === undefined) return undefined;
  if (total === null) return null;
  return qty !== null && qty > 0 ? total / qty : total;
}

export type LiveTotal = {
  /** Il conto della voce: "8 mq × 9,00 €/mq + manodopera 2 ore × 40,00 €/ora = 152,00 €". */
  text: string;
  /** Manca qualcosa per arrivare al totale. */
  missing: boolean;
  /** Cosa mostrare nella vendita vuota: il prezzo calcolato dall'acquisto. */
  placeholder: string | null;
  /** Il totale della voce, se si arriva a calcolarlo. */
  amount: number | null;
  /** Il conto senza il totale, per quando il totale si mostra a parte. */
  formula: string;
};

/** Il conto della voce mentre la si scrive, con le stesse regole del preventivo. */
export function liveTotal(d: RowDraft, pricing: PricingContext): LiveTotal {
  const final = draftFinalPrice(d);
  if (final === undefined) return invalid();
  if (final !== null) {
    const quantity = parseDecimal(d.quantity) ?? null;
    const unit = d.unit.trim() || null;
    const f = rowFigures({ quantity, unit, unitPrice: null, materialCost: null, finalPrice: final }, pricing);
    const formula = quantity !== null ? `${formatEuro(final)}${perUnit(unit) || " cad."} tutto compreso` : "A corpo, tutto compreso";
    return { text: `${formula} = ${formatEuro(f.revenue!)}`, formula, missing: false, placeholder: null, amount: f.revenue };
  }
  const base = ownTotal(d, pricing);
  const laborQty = parseDecimal(d.laborQty ?? "");
  if (!d.laborIncluded || laborQty === undefined || laborQty === null || laborQty <= 0) return base;
  const quantity = parseDecimal(d.quantity);
  const unitPrice = parseDecimal(d.unitPrice);
  const cost = parseDecimal(d.materialCost);
  if (quantity === undefined || unitPrice === undefined || cost === undefined) return base;
  // Manodopera inclusa: al conto della voce si aggiunge il suo tempo alla tariffa.
  const plain = { quantity, unit: d.unit.trim() || null, unitPrice, materialCost: cost, laborQty, laborUnit: d.laborUnit ?? "ore", laborIncluded: true };
  if (laborBucket(plain) !== "row") return base;
  const own = draftLaborRate(d, laborHours(plain));
  const row = { ...plain, laborRate: own ?? null };
  const f = rowFigures(row, pricing);
  const rate = laborRateOf(row, pricing);
  const time = `manodopera ${workTimeText(laborHours(row)!)}`;
  const priced = f.price !== null;
  if (own === undefined || rate === null) {
    const text = priced ? `${base.formula} + manodopera senza tariffa` : "Manodopera senza tariffa";
    return { text, formula: text, missing: true, placeholder: base.placeholder, amount: null };
  }
  const posa = `${time} × ${formatEuro(rate)}/ora`;
  const formula = priced ? `${base.formula} + ${posa}` : posa;
  return { text: `${formula} = ${formatEuro(f.revenue!)}`, formula, missing: false, placeholder: base.placeholder, amount: f.revenue };
}

function invalid(): LiveTotal {
  const text = "Scrivi solo numeri (es. 12,50).";
  return { text, formula: text, missing: true, placeholder: null, amount: null };
}

/** Il conto della voce senza la manodopera. */
function ownTotal(d: RowDraft, pricing: PricingContext): LiveTotal {
  const quantity = parseDecimal(d.quantity);
  const unitPrice = parseDecimal(d.unitPrice);
  const cost = parseDecimal(d.materialCost);
  if (quantity === undefined || unitPrice === undefined || cost === undefined) return invalid();
  const unit = d.unit.trim() || null;
  const f = rowFigures({ quantity, unit, unitPrice, materialCost: cost }, pricing);
  const each = f.price !== null ? `${formatEuro(f.price)}${perUnit(unit)}` : null;
  const placeholder = unitPrice === null && f.price !== null ? formatEuro(f.price) : null;
  if (f.price === null) {
    const text = "Senza prezzo: scrivi l'acquisto, la vendita o il totale.";
    return { text, formula: text, missing: true, placeholder, amount: null };
  }
  if (quantity === null) return { text: `A corpo: ${formatEuro(f.price)}`, formula: "A corpo", missing: false, placeholder, amount: f.price };
  const qtyText = quantityLabel(quantity, unit) ?? "";
  const formula = `${qtyText} × ${each}`;
  return { text: `${formula} = ${formatEuro(f.revenue!)}`, formula, missing: false, placeholder, amount: f.revenue };
}
