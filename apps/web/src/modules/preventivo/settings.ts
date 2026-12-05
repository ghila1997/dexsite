import type { Database } from "@/lib/supabase/database.types";
import { parseGroupSettings } from "./build";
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
  };
}
