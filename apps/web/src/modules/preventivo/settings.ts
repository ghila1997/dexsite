import type { Database } from "@/lib/supabase/database.types";
import { toLaborUnit, toRounding, type PricingContext } from "@/modules/prezzi/pricing";
import { parseGroupSettings, pricingOf } from "./build";
import { VAT_RATES, type QuoteSettings, type VatRate } from "./types";

type QuoteRow = Database["public"]["Tables"]["quotes"]["Row"];

export function toVatRate(n: number | null | undefined): VatRate {
  return (VAT_RATES as readonly number[]).includes(n ?? -1) ? (n as VatRate) : 22;
}

/** Riga di `quotes` -> impostazioni. Valori inattesi tornano ai predefiniti invece di rompere la pagina. */
export function rowToSettings(r: QuoteRow): QuoteSettings {
  return {
    groupMode: r.group_mode === "room" ? "room" : "none",
    vatRate: toVatRate(r.vat_rate),
    discount: r.discount,
    includedNotes: r.included_notes,
    excludedNotes: r.excluded_notes,
    conditions: r.conditions,
    groupSettings: parseGroupSettings(r.group_settings),
    markup: r.material_markup,
    rate: r.hourly_rate,
    laborUnit: toLaborUnit(r.labor_unit),
    rounding: toRounding(r.price_rounding),
  };
}

type ProfilePricing = { hourly_rate: number | null; labor_unit: string } | null | undefined;

/**
 * Contesto di prezzo della scheda: quello del preventivo se esiste gia', altrimenti i predefiniti del profilo
 * (cosi' scheda e preventivo danno lo stesso totale).
 */
export function pricingFor(quote: QuoteRow | null | undefined, profile: ProfilePricing): PricingContext {
  if (quote) return pricingOf(rowToSettings(quote));
  return { markup: null, rate: profile?.hourly_rate ?? null, laborUnit: toLaborUnit(profile?.labor_unit), rounding: "cent" };
}
