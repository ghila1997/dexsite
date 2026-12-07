import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { toVatRate } from "./settings";

type Db = SupabaseClient<Database>;
type QuoteRow = Database["public"]["Tables"]["quotes"]["Row"];
type ProfileDefaults = {
  default_vat_rate?: number | null;
  default_conditions?: string | null;
  hourly_rate?: number | null;
  daily_rate?: number | null;
} | null;

/**
 * Il preventivo nasce alla prima apertura della scheda, con IVA, condizioni e tariffe copiate dal profilo:
 * cambiare il profilo dopo non sposta questo preventivo. Due aperture insieme non ne creano due
 * (unique su inspection_id).
 */
export async function ensureQuote(supabase: Db, inspectionId: string, existing: QuoteRow | null, profile: ProfileDefaults): Promise<QuoteRow | null> {
  if (existing) return existing;
  await supabase.from("quotes").upsert(
    {
      inspection_id: inspectionId,
      vat_rate: toVatRate(profile?.default_vat_rate),
      conditions: profile?.default_conditions ?? null,
      hourly_rate: profile?.hourly_rate ?? null,
      daily_rate: profile?.daily_rate ?? null,
    },
    { onConflict: "inspection_id", ignoreDuplicates: true },
  );
  const { data } = await supabase.from("quotes").select("*").eq("inspection_id", inspectionId).maybeSingle();
  return data;
}
