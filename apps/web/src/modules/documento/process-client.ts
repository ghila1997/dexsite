/**
 * Chiede al server di elaborare i vocali, uno alla volta e in ordine di registrazione
 * (cosi' ogni vocale vede il documento aggiornato dal precedente). Gli errori non si
 * propagano: lo stato di ogni vocale e' nel database e la pagina lo mostra.
 */
export async function requestProcessing(noteIds: string[]): Promise<void> {
  for (const id of noteIds) {
    try {
      await fetch(`/api/voice-notes/${id}/process`, { method: "POST" });
    } catch {
      // Rete assente: il vocale resta "in attesa" e si riprova.
    }
  }
}
