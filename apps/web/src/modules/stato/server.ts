import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { PROFILE_PRICING } from "@/modules/preventivo/settings";
import { buildOverview, type RawInspection } from "./overview";

/**
 * Sopralluoghi, preventivi e profilo in un solo giro (tre richieste in parallelo), poi i conti.
 * Serve a Home, Attivita' e Statistiche: stesso calcolo dei totali della scheda del sopralluogo.
 */
export async function loadOverview(supabase: SupabaseClient<Database>, limit: number) {
  const [{ data: inspections, error }, { data: quotes }, { data: profile }] = await Promise.all([
    supabase
      .from("inspections")
      .select("id, status, started_at, sites(id, address, clients(id, name, phone)), inspection_items(*), voice_notes(status)")
      .order("started_at", { ascending: false })
      .limit(limit),
    supabase.from("quotes").select("*"),
    supabase.from("profiles").select(PROFILE_PRICING).maybeSingle(),
  ]);
  if (error) return null;
  return buildOverview((inspections ?? []) as unknown as RawInspection[], quotes ?? [], profile, new Date());
}
