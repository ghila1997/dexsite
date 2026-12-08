import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { sendPatch } from "@/modules/invio/send";
import { loadQuoteForPdf } from "@/modules/invio/server";

/**
 * La condivisione e' andata a buon fine (l'artigiano ha scelto a chi mandarlo dal menu del telefono):
 * si salva la copia di cio' che e' partito, lo stato passa a "Inviato" e il sopralluogo si chiude, cioe' il
 * preventivo si blocca (righe, prezzi e opzioni; vedi la migrazione lock_after_send). Con vocali ancora in
 * elaborazione resta aperto: le loro righe devono poter arrivare.
 */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) return Response.json({ error: "bad_id" }, { status: 400 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });

  const now = new Date();
  const loaded = await loadQuoteForPdf(supabase, id, now);
  // Senza numero il PDF non e' stato preparato per l'invio: niente da segnare.
  if (!loaded || !loaded.current.number) return Response.json({ error: "not_found" }, { status: 404 });
  if (loaded.blockers.length > 0) return Response.json({ error: "blocked", blockers: loaded.blockers }, { status: 409 });

  const { error } = await supabase.from("quotes").update(sendPatch(loaded.status, loaded.current, now)).eq("id", id);
  if (error) return Response.json({ error: "save_failed" }, { status: 500 });

  const { data: q } = await supabase.from("quotes").select("inspection_id").eq("id", id).maybeSingle();
  if (q) {
    const { count } = await supabase
      .from("voice_notes")
      .select("id", { count: "exact", head: true })
      .eq("inspection_id", q.inspection_id)
      .in("status", ["pending", "transcribing", "extracting"]);
    if (count === 0) {
      await supabase.from("inspections").update({ status: "closed", closed_at: now.toISOString() }).eq("id", q.inspection_id).eq("status", "open");
    }
  }
  return Response.json({ ok: true });
}
