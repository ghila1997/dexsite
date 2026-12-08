import { createClient } from "@/lib/supabase/browser";
import { locationColumns, type Coords } from "./location";

/** Assegna (o riassegna) un sopralluogo aperto a un cliente, con l'indirizzo dei lavori. Il messaggio d'errore, o null. */
export async function assignInspection(
  inspectionId: string,
  clientId: string,
  address: string | null,
  coords: Coords | null = null,
): Promise<string | null> {
  const { data: rows, error } = await createClient()
    .from("inspections")
    .update({ client_id: clientId, address, ...locationColumns(coords) })
    .eq("id", inspectionId)
    .select("id");
  // Nessuna riga aggiornata = sopralluogo chiuso (non si modifica piu') o non trovato.
  if (error || !rows || rows.length === 0) return "Impossibile assegnarlo. Riprova.";
  return null;
}
