import { getEnv } from "@/lib/env";
import { checkSupabase } from "@/lib/health";

export async function GET() {
  let env;
  try {
    env = getEnv();
  } catch {
    return Response.json({ ok: false, error: "config" }, { status: 503 });
  }
  const supabase = await checkSupabase(env);
  return Response.json({ ok: supabase, supabase }, { status: supabase ? 200 : 503 });
}
