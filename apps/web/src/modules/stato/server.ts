import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { PROFILE_PRICING } from "@/modules/preventivo/settings";
import { buildOverview, type RawFreeTask, type RawInspection } from "./overview";

/**
 * Sopralluoghi, preventivi e profilo in un solo giro (tre richieste in parallelo), poi i conti.
 * Serve a Home, Attivita' e Statistiche: stesso calcolo dei totali della scheda del sopralluogo.
 */
export async function loadOverview(supabase: SupabaseClient<Database>, limit: number, ids?: string[]) {
  let query = supabase
    .from("inspections")
    .select("id, status, started_at, title, address, clients(id, name, phone), inspection_items(*), voice_notes(status)")
    .order("started_at", { ascending: false })
    .limit(limit);
  // Ricerca: solo i sopralluoghi trovati (al massimo 200, gia' filtrati dalla RLS).
  if (ids) query = query.in("id", ids.length > 0 ? ids : ["00000000-0000-0000-0000-000000000000"]);
  const [{ data: inspections, error }, { data: quotes }, { data: profile }, { data: free }] = await Promise.all([
    query,
    supabase.from("quotes").select("*"),
    supabase.from("profiles").select(PROFILE_PRICING).maybeSingle(),
    // Attivita' libere (senza sopralluogo), con il loro cliente se c'e'.
    supabase.from("inspection_items").select("*, clients(id, name)").is("inspection_id", null).order("created_at", { ascending: true }),
  ]);
  if (error) return null;
  return buildOverview((inspections ?? []) as unknown as RawInspection[], quotes ?? [], profile, new Date(), (free ?? []) as unknown as RawFreeTask[]);
}

/** Gli id dei sopralluoghi che corrispondono alla ricerca (cliente, indirizzo, titolo, voci); null se la ricerca non riesce. */
export async function searchInspections(supabase: SupabaseClient<Database>, q: string): Promise<string[] | null> {
  const { data, error } = await supabase.rpc("search_inspections", { q });
  if (error) return null;
  return (data ?? []) as string[];
}
