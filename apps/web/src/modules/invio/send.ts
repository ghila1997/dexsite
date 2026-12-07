import type { Json } from "@/lib/supabase/database.types";
import { statusPatch, type QuoteStatus } from "@/modules/stato/status";
import type { QuotePdfData } from "./data";

/**
 * Cosa cambia nel preventivo quando la condivisione e' andata a buon fine.
 * - Da preparare -> Inviato, con la data di oggi.
 * - Gia' inviato: la data si aggiorna, quindi "Da risentire" riparte da qui.
 * - Accettato o perso: lo stato e la data d'invio restano (la data serve ai giorni di risposta
 *   nelle statistiche); si aggiorna solo la copia di cio' che e' partito.
 */
export function sendPatch(status: QuoteStatus, snapshot: QuotePdfData, now: Date) {
  const sent_snapshot = snapshot as unknown as Json;
  if (status === "draft") return { ...statusPatch("sent", null, now), sent_snapshot };
  if (status === "sent") return { sent_at: now.toISOString(), sent_snapshot };
  return { sent_snapshot };
}
