import { round2 } from "@/modules/prezzi/pricing";
import type { VatRate } from "./types";

/** Imponibile, IVA e totale con uno sconto: stessi conti di `buildClientQuote` (IVA arrotondata una volta). */
export function totalsWith(subtotal: number, discount: number, vatRate: VatRate) {
  const d = round2(Math.min(Math.max(discount, 0), subtotal));
  const taxable = round2(subtotal - d);
  const vat = round2((taxable * vatRate) / 100);
  return { discount: d, taxable, vat, total: round2(taxable + vat) };
}

export type FinalPrice =
  | { ok: true; discount: number; pct: number; taxable: number; vat: number; total: number }
  | { ok: false; reason: "invalid" | "above" };

/**
 * Lo sconto che porta il preventivo alla cifra tonda scritta dall'artigiano.
 * Con IVA inclusa la divisione puo' cadere a meta' di un centesimo: tra gli sconti vicini si prende
 * quello che fa tornare il totale esatto, se c'e'.
 * Una cifra sopra il totale delle voci non e' uno sconto: si rifiuta (per alzare il prezzo si cambiano le voci).
 */
export function discountForTarget(subtotal: number, target: number, vatRate: VatRate, vatIncluded: boolean): FinalPrice {
  if (!Number.isFinite(target) || target < 0 || subtotal <= 0) return { ok: false, reason: "invalid" };
  const wantedTaxable = vatIncluded ? target / (1 + vatRate / 100) : target;
  const raw = round2(subtotal - wantedTaxable);
  if (raw < 0) return { ok: false, reason: "above" };

  let best = totalsWith(subtotal, raw, vatRate);
  if (vatIncluded) {
    for (const d of [raw - 0.01, raw + 0.01, raw - 0.02, raw + 0.02]) {
      const t = totalsWith(subtotal, round2(d), vatRate);
      if (Math.abs(t.total - target) < Math.abs(best.total - target)) best = t;
    }
  }
  return { ok: true, ...best, pct: best.discount / subtotal };
}

/** Sconto in percentuale sulle voci, in euro. */
export function discountFromPct(subtotal: number, pct: number): number | null {
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) return null;
  return round2((subtotal * pct) / 100);
}
