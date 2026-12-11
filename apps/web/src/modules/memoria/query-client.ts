import { QueryClient } from "@tanstack/react-query";

/** Una settimana: oltre, la memoria salvata nel telefono si butta e si riparte dal database. */
export const CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

/**
 * Cambia quando cambia la forma dei dati salvati: la memoria vecchia si butta invece di rompere una schermata.
 * Le chiavi delle domande contengono gia' le colonne lette, quindi basta cambiarlo per le modifiche al database.
 */
export const CACHE_VERSION = "1";

/**
 * La schermata mostra subito quello che c'e' in memoria e intanto chiede al database se e' cambiato qualcosa:
 * all'apertura, al ritorno nell'app e al ritorno della rete. Cinque secondi evitano di richiedere la stessa
 * cosa passando avanti e indietro tra due schermate.
 */
export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5_000,
        gcTime: CACHE_MAX_AGE,
        retry: 1,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
      },
    },
  });
}
