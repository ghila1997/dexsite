import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { fetchOverviewRows, overviewFrom } from "./rows";

/**
 * Sopralluoghi, preventivi e profilo in un solo giro (richieste in parallelo), poi i conti.
 * Per le pagine ancora costruite dal server (Statistiche, scheda cliente): stesso calcolo della Home.
 */
export async function loadOverview(supabase: SupabaseClient<Database>, limit: number, ids?: string[]) {
  const rows = await fetchOverviewRows(supabase, limit, ids);
  return rows ? overviewFrom(rows) : null;
}

/** Gli id dei sopralluoghi che corrispondono alla ricerca (cliente, indirizzo, titolo, voci); null se la ricerca non riesce. */
export async function searchInspections(supabase: SupabaseClient<Database>, q: string): Promise<string[] | null> {
  const { data, error } = await supabase.rpc("search_inspections", { q });
  if (error) return null;
  return (data ?? []) as string[];
}
