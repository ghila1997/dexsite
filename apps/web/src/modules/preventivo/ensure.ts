import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { newQuoteFields, type ProfileQuoteDefaults } from "./settings";

type Db = SupabaseClient<Database>;
type QuoteRow = Database["public"]["Tables"]["quotes"]["Row"];

/** Colonne del profilo copiate nel preventivo quando nasce. */
export const PROFILE_QUOTE_DEFAULTS = "default_vat_rate, default_conditions, default_included_notes, default_excluded_notes, default_price_view, default_group_mode";

/**
 * Il preventivo nasce alla prima apertura della scheda, con IVA, compreso, condizioni e vista dei prezzi
 * copiati dal profilo: cambiare il profilo dopo non li sposta. Due aperture insieme non ne creano due
 * (unique su inspection_id).
 */
export async function ensureQuote(supabase: Db, inspectionId: string, existing: QuoteRow | null, profile: ProfileQuoteDefaults): Promise<QuoteRow | null> {
  if (existing) return existing;
  // Il preventivo appena creato torna dalla scrittura stessa; se un'altra apertura l'ha creato un attimo
  // prima (conflitto ignorato, nessuna riga), si rilegge.
  const { data: created } = await supabase
    .from("quotes")
    .upsert(newQuoteFields(inspectionId, profile), { onConflict: "inspection_id", ignoreDuplicates: true })
    .select("*")
    .maybeSingle();
  if (created) return created;
  const { data } = await supabase.from("quotes").select("*").eq("inspection_id", inspectionId).maybeSingle();
  return data;
}
