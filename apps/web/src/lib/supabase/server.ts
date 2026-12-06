import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getEnv } from "@/lib/env";
import type { Database } from "./database.types";

export async function createClient() {
  const env = getEnv();
  const cookieStore = await cookies();
  // Il client Supabase legge l'ora (Date.now): vietato nella preparazione anticipata delle pagine.
  await connection();
  return createServerClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Chiamato da un Server Component: i cookie li aggiorna il proxy.
        }
      },
    },
  });
}

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Chi e' entrato, dal token nei cookie verificato con la chiave pubblica (firma ES256): nessuna
 * chiamata al server di autenticazione, quindi una pagina non aspetta un viaggio in piu'.
 * Stessa forma di `auth.getUser()` per poterlo mettere in un Promise.all. I dati restano protetti da RLS.
 */
export async function sessionUser(supabase: ServerClient) {
  const { data } = await supabase.auth.getClaims();
  const c = data?.claims;
  const user = c?.sub ? { id: c.sub, email: typeof c.email === "string" ? c.email : null } : null;
  return { data: { user } };
}
