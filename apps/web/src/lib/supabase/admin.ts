import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getEnv } from "@/lib/env";
import type { Database } from "./database.types";
import { freshFetch } from "./server";

/**
 * Client con la chiave di servizio: salta la RLS. Solo nel server e solo per scrivere lo stato dell'abbonamento
 * (avvisi di Stripe e codice cliente). Mai in un componente del browser.
 */
export function createAdminClient(serviceRoleKey: string) {
  if (typeof window !== "undefined") throw new Error("Client di servizio usato nel browser");
  return createSupabaseClient<Database>(getEnv().supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: freshFetch },
  });
}
