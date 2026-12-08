import { z } from "zod";
import { getServerEnv } from "@/lib/env-server";
import { createClient } from "@/lib/supabase/server";
import { loadAccess } from "@/modules/abbonamento/server";
import { buildTitleDeps, generateJobTitle } from "@/modules/stato/title-job";

export const maxDuration = 60;

/**
 * Il titolo del lavoro dall'AI, letto tutto il sopralluogo. Parte alla chiusura (dal telefono);
 * un titolo scritto a mano non si tocca. Con i permessi dell'utente: un sopralluogo di un altro
 * risulta inesistente.
 */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) return Response.json({ error: "bad_id" }, { status: 400 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });

  // Abbonamento scaduto: resta il titolo provvisorio.
  if (!(await loadAccess(supabase)).active) return Response.json({ error: "subscription" }, { status: 402 });

  let env;
  try {
    env = getServerEnv();
  } catch {
    return Response.json({ error: "config" }, { status: 503 });
  }
  const result = await generateJobTitle(id, buildTitleDeps(supabase, env));
  return Response.json({ result }, { status: result === "not_found" ? 404 : 200 });
}
