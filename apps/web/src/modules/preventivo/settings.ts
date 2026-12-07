import type { Database } from "@/lib/supabase/database.types";
import { toRounding } from "@/modules/prezzi/pricing";
import { parseGroupSettings } from "./build";
import { priceViewPatch, type PriceView } from "./price-view";
import { DEFAULT_SETTINGS, VAT_RATES, type QuoteSettings, type VatRate } from "./types";

type QuoteRow = Database["public"]["Tables"]["quotes"]["Row"];
type QuoteInsert = Database["public"]["Tables"]["quotes"]["Insert"];

/** Colonne del profilo che servono ai conti: si leggono insieme ovunque si calcola un preventivo. */
export const PROFILE_PRICING = "hourly_cost, hourly_rate, daily_rate, default_markup, price_rounding, default_vat_rate";

/**
 * Prezzi del listino (Tu › Prezzi): valgono per tutti i preventivi non ancora inviati.
 * Quelli inviati restano com'erano nel PDF salvato all'invio.
 */
type PricingColumns = {
  hourly_rate?: number | null;
  daily_rate?: number | null;
  default_markup?: number | null;
  price_rounding?: string | null;
  default_vat_rate?: number | null;
};
export type ProfilePricing = PricingColumns | null | undefined;

/** Predefiniti copiati nel preventivo quando nasce. */
export type ProfileQuoteDefaults =
  | (PricingColumns & {
      default_conditions?: string | null;
      default_included_notes?: string | null;
      default_excluded_notes?: string | null;
      default_price_view?: string | null;
    })
  | null
  | undefined;

export function toVatRate(n: number | null | undefined): VatRate {
  return (VAT_RATES as readonly number[]).includes(n ?? -1) ? (n as VatRate) : 22;
}

export function toPriceView(v: unknown): PriceView {
  return v === "room" || v === "total" ? v : "items";
}

function pricingOf(p: ProfilePricing): Pick<QuoteSettings, "markup" | "hourlyRate" | "dailyRate" | "rounding"> {
  return {
    markup: p?.default_markup ?? null,
    hourlyRate: p?.hourly_rate ?? null,
    dailyRate: p?.daily_rate ?? null,
    rounding: toRounding(p?.price_rounding),
  };
}

/** Riga di `quotes` + prezzi del listino -> impostazioni. Valori inattesi tornano ai predefiniti invece di rompere la pagina. */
export function rowToSettings(r: QuoteRow, profile: ProfilePricing): QuoteSettings {
  return {
    groupMode: r.group_mode === "room" ? "room" : "none",
    vatRate: toVatRate(r.vat_rate),
    discount: r.discount,
    includedNotes: r.included_notes,
    excludedNotes: r.excluded_notes,
    conditions: r.conditions,
    groupSettings: parseGroupSettings(r.group_settings),
    ...pricingOf(profile),
  };
}

/**
 * Impostazioni con cui fare i conti: quelle del preventivo se esiste gia', altrimenti quelle con cui nascera'.
 * Cosi' Home e scheda danno sempre lo stesso totale.
 */
export function settingsFor(quote: QuoteRow | null | undefined, profile: ProfilePricing): QuoteSettings {
  if (quote) return rowToSettings(quote, profile);
  return { ...DEFAULT_SETTINGS, vatRate: toVatRate(profile?.default_vat_rate ?? 22), ...pricingOf(profile) };
}

/** I campi con cui nasce un preventivo: copiati dal profilo, poi si cambiano solo su quel preventivo. */
export function newQuoteFields(inspectionId: string, p: ProfileQuoteDefaults): QuoteInsert {
  const view = priceViewPatch(toPriceView(p?.default_price_view), {}, []);
  return {
    inspection_id: inspectionId,
    vat_rate: toVatRate(p?.default_vat_rate),
    conditions: p?.default_conditions ?? null,
    included_notes: p?.default_included_notes ?? null,
    excluded_notes: p?.default_excluded_notes ?? null,
    group_mode: view.group_mode,
    group_settings: view.group_settings,
  };
}
