import { z } from "zod";
import { getServerEnv } from "@/lib/env-server";
import { createClient } from "@/lib/supabase/server";
import { processVoiceNote } from "@/modules/documento/process";
import { buildProcessDeps } from "@/modules/documento/server";

// Trascrizione + AI possono durare decine di secondi.
export const maxDuration = 60;

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) {
    return Response.json({ error: "bad_id" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });

  let env;
  try {
    env = getServerEnv();
  } catch {
    return Response.json({ error: "config" }, { status: 503 });
  }

  // Con i permessi dell'utente: la RLS garantisce che tocchi solo i suoi vocali.
  const result = await processVoiceNote(id, buildProcessDeps(supabase, env));
  return Response.json({ result });
}
