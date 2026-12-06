import type { Database } from "@/lib/supabase/database.types";
import { toRounding } from "@/modules/prezzi/pricing";
import { parseGroupSettings } from "./build";
import { DEFAULT_SETTINGS, VAT_RATES, type QuoteSettings, type VatRate } from "./types";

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
    hourlyRate: r.hourly_rate,
    dailyRate: r.daily_rate,
    rounding: toRounding(r.price_rounding),
  };
}

type ProfileDefaults = { hourly_rate: number | null; daily_rate: number | null; default_vat_rate?: number | null } | null | undefined;

/**
 * Impostazioni con cui fare i conti: quelle del preventivo se esiste gia', altrimenti quelle con cui nascera'
 * (predefiniti del profilo). Cosi' scheda e preventivo danno sempre lo stesso totale.
 */
export function settingsFor(quote: QuoteRow | null | undefined, profile: ProfileDefaults): QuoteSettings {
  if (quote) return rowToSettings(quote);
  return {
    ...DEFAULT_SETTINGS,
    vatRate: toVatRate(profile?.default_vat_rate ?? 22),
    hourlyRate: profile?.hourly_rate ?? null,
    dailyRate: profile?.daily_rate ?? null,
  };
}
