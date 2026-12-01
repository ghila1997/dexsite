import type { AppEnv } from "./env";

/** Verifica che Supabase risponda. Non lancia mai: restituisce true/false. */
export async function checkSupabase(
  env: AppEnv,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 4000,
): Promise<boolean> {
  try {
    const res = await fetchImpl(`${env.supabaseUrl}/auth/v1/health`, {
      headers: { apikey: env.supabaseAnonKey },
      signal: AbortSignal.timeout(timeoutMs),
    });
    return res.ok;
  } catch {
    return false;
  }
}
