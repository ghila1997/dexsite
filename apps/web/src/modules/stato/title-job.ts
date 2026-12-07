import type { SupabaseClient } from "@supabase/supabase-js";
import type { ServerEnv } from "@/lib/env-server";
import { suggestTitle } from "@/lib/openai";
import type { Database } from "@/lib/supabase/database.types";
import type { ChatMessage } from "@/modules/documento/prompt";
import type { DocItem } from "@/modules/documento/types";
import { buildTitleMessages, parseTitleOutput, toTitleSource, type TitleSource } from "./title";

export type TitleDeps = {
  load(inspectionId: string): Promise<{ source: TitleSource | null; transcripts: string[]; items: Pick<DocItem, "zone" | "title" | "room" | "excluded">[] } | null>;
  suggest(messages: ChatMessage[]): Promise<unknown>;
  /** Salva solo se nel frattempo nessuno l'ha scritto a mano; true se salvato. */
  save(inspectionId: string, title: string): Promise<boolean>;
};

export type TitleResult = "saved" | "manual" | "empty" | "unclear" | "not_found" | "error";

/**
 * Chiede all'AI il titolo del lavoro leggendo tutto il sopralluogo. Non lancia mai: un errore
 * lascia il titolo provvisorio e non blocca la chiusura o l'invio.
 */
export async function generateJobTitle(inspectionId: string, deps: TitleDeps): Promise<TitleResult> {
  try {
    const data = await deps.load(inspectionId);
    if (!data) return "not_found";
    if (data.source === "user") return "manual";
    const hasItems = data.items.some((i) => i.zone === "items" && !i.excluded);
    if (data.transcripts.length === 0 && !hasItems) return "empty";
    const title = parseTitleOutput(await deps.suggest(buildTitleMessages(data.transcripts, data.items)));
    if (!title) return "unclear";
    return (await deps.save(inspectionId, title)) ? "saved" : "manual";
  } catch {
    return "error";
  }
}

export function buildTitleDeps(supabase: SupabaseClient<Database>, env: ServerEnv): TitleDeps {
  return {
    async load(id) {
      const [{ data: insp }, { data: notes }, { data: items }] = await Promise.all([
        supabase.from("inspections").select("title_source").eq("id", id).maybeSingle(),
        supabase.from("voice_notes").select("transcript").eq("inspection_id", id).order("created_at", { ascending: true }),
        supabase.from("inspection_items").select("zone, title, room, excluded").eq("inspection_id", id).order("sort_order", { ascending: true }),
      ]);
      if (!insp) return null;
      return {
        source: toTitleSource(insp.title_source),
        transcripts: (notes ?? []).map((n) => n.transcript ?? "").filter((t) => t.trim() !== ""),
        items: (items ?? []).map((i) => ({ zone: i.zone as DocItem["zone"], title: i.title, room: i.room, excluded: i.excluded })),
      };
    },
    suggest: (messages) => suggestTitle(env, messages),
    async save(id, title) {
      // Funzione nel database: vale anche a sopralluogo chiuso e non tocca mai un titolo scritto a mano.
      const { data, error } = await supabase.rpc("set_inspection_title", { p_id: id, p_title: title, p_source: "ai" });
      if (error) throw new Error("Salvataggio del titolo non riuscito");
      return data === true;
    },
  };
}

/**
 * Prima dell'invio: se il lavoro non ha ancora un titolo (sopralluogo mai chiuso), lo chiede all'AI.
 * Un titolo che c'e' gia' (dell'AI o scritto a mano) resta.
 */
export async function titleIfMissing(supabase: SupabaseClient<Database>, env: ServerEnv, quoteId: string): Promise<TitleResult | "present"> {
  const { data: q } = await supabase.from("quotes").select("inspection_id, inspections(title)").eq("id", quoteId).maybeSingle();
  if (!q) return "not_found";
  if (q.inspections?.title) return "present";
  return generateJobTitle(q.inspection_id, buildTitleDeps(supabase, env));
}
