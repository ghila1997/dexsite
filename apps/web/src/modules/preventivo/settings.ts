import type { Database } from "@/lib/supabase/database.types";
import { toRounding } from "@/modules/prezzi/pricing";
import { parseGroupSettings } from "./build";
import { viewPatch, type PriceLevel } from "./price-view";
import { DEFAULT_SETTINGS, VAT_RATES, type GroupMode, type QuoteSettings, type VatRate } from "./types";

type QuoteRow = Database["public"]["Tables"]["quotes"]["Row"];
type QuoteInsert = Database["public"]["Tables"]["quotes"]["Insert"];

/** Colonne del profilo che servono ai conti: si leggono insieme ovunque si calcola un preventivo. */
export const PROFILE_PRICING = "hourly_cost, hourly_rate, daily_rate, default_markup, price_rounding, default_vat_rate";

/**
 * Prezzi del listino (Impostazioni › Tariffe e ricarichi): valgono per i preventivi "Da preparare".
 * Quando un preventivo esce da "Da preparare" il database copia questi valori nel preventivo
 * (trigger `quotes_fix_prices`) e da li' in poi valgono quelli: il listino non lo sposta piu'.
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
      default_group_mode?: string | null;
    })
  | null
  | undefined;

export function toVatRate(n: number | null | undefined): VatRate {
  return (VAT_RATES as readonly number[]).includes(n ?? -1) ? (n as VatRate) : 22;
}

/** Il livello dei prezzi predefinito ("room" e "kind" sono i valori di prima: il totale di ogni gruppo). */
export function toPriceLevel(v: unknown): PriceLevel {
  if (v === "total") return "total";
  return v === "groups" || v === "room" || v === "kind" ? "groups" : "items";
}

export function toGroupMode(v: unknown): GroupMode {
  return v === "room" || v === "kind" ? v : "none";
}

function pricingOf(p: ProfilePricing): Pricing {
  return {
    markup: p?.default_markup ?? null,
    hourlyRate: p?.hourly_rate ?? null,
    dailyRate: p?.daily_rate ?? null,
    rounding: toRounding(p?.price_rounding),
  };
}

type Pricing = Pick<QuoteSettings, "markup" | "hourlyRate" | "dailyRate" | "rounding">;

/** Un preventivo inviato, accettato o perso ha i suoi prezzi, fissati quando e' uscito da "Da preparare". */
export function pricesFixed(r: Pick<QuoteRow, "status">): boolean {
  return r.status !== "draft";
}

function quotePricing(r: QuoteRow): Pricing {
  return { markup: r.material_markup, hourlyRate: r.hourly_rate, dailyRate: r.daily_rate, rounding: toRounding(r.price_rounding) };
}

/** I prezzi fissati sul preventivo sono diversi da quelli del listino di oggi? (Solo per i preventivi gia' usciti.) */
export function pricingChanged(r: QuoteRow, profile: ProfilePricing): boolean {
  if (!pricesFixed(r)) return false;
  const a = quotePricing(r);
  const b = pricingOf(profile);
  return a.markup !== b.markup || a.hourlyRate !== b.hourlyRate || a.dailyRate !== b.dailyRate || a.rounding !== b.rounding;
}

/** I valori da scrivere sul preventivo per passarlo ai prezzi del listino di oggi. */
export function currentPricingPatch(profile: ProfilePricing) {
  const p = pricingOf(profile);
  return { material_markup: p.markup, hourly_rate: p.hourlyRate, daily_rate: p.dailyRate, price_rounding: p.rounding };
}

/** Riga di `quotes` + prezzi del listino -> impostazioni. Valori inattesi tornano ai predefiniti invece di rompere la pagina. */
export function rowToSettings(r: QuoteRow, profile: ProfilePricing): QuoteSettings {
  return {
    groupMode: r.group_mode === "room" || r.group_mode === "kind" ? r.group_mode : "none",
    vatRate: toVatRate(r.vat_rate),
    discount: r.discount,
    includedNotes: r.included_notes,
    excludedNotes: r.excluded_notes,
    conditions: r.conditions,
    groupSettings: parseGroupSettings(r.group_settings),
    ...(pricesFixed(r) ? quotePricing(r) : pricingOf(profile)),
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
  const view = viewPatch(toGroupMode(p?.default_group_mode), toPriceLevel(p?.default_price_view), {}, []);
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
