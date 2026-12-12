import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { PROFILE_PRICING } from "@/modules/preventivo/settings";
import { buildOverview, type RawFreeTask, type RawInspection, type RawProfile } from "./overview";

type QuoteRow = Database["public"]["Tables"]["quotes"]["Row"];

export const OVERVIEW_SELECT =
  "id, status, started_at, title, address, labor_total_qty, labor_total_unit, labor_total_price, labor_seen_hours, labor_seen_days, clients(id, name, phone), inspection_items(*), voice_notes(status)";

/** Le righe del database da cui nascono Home, Attivita', Clienti e Statistiche. Nessun conto: quelli li fa buildOverview. */
export type OverviewRows = {
  inspections: RawInspection[];
  quotes: QuoteRow[];
  profile: RawProfile;
  free: RawFreeTask[];
};

/** Sopralluoghi, preventivi, profilo e attivita' libere in quattro richieste in parallelo; null se i sopralluoghi non arrivano. */
export async function fetchOverviewRows(supabase: SupabaseClient<Database>, limit: number, ids?: string[]): Promise<OverviewRows | null> {
  let query = supabase.from("inspections").select(OVERVIEW_SELECT).order("started_at", { ascending: false }).limit(limit);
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
  return {
    inspections: (inspections ?? []) as unknown as RawInspection[],
    quotes: quotes ?? [],
    profile: profile as RawProfile,
    free: (free ?? []) as unknown as RawFreeTask[],
  };
}

/** I conti sulle righe, con l'ora di adesso (scadenze, "da sollecitare"). */
export function overviewFrom(rows: OverviewRows, now = new Date()) {
  return buildOverview(rows.inspections, rows.quotes, rows.profile, now, rows.free);
}
