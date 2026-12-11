# Modulo: Memoria (navigazione fluida)

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Tiene sul telefono i dati delle schermate disegnate dal telefono, così compaiono subito e si aggiornano da sole in sottofondo, senza sagoma. Oggi lo usano le 4 schermate della barra in basso: Home, Attività, Clienti, Listino (tappa 9-0, pezzo 1).

**Non fa**: lavoro completamente offline (le scritture vanno al database come prima; senza rete si vedono gli ultimi dati, non si salvano modifiche). Non copre ancora la scheda del sopralluogo e le Impostazioni, che restano costruite dal server (pezzi 2 e 3).

## Interfacce

- **Espone**:
  - `MemoryProvider` (`provider.tsx`), messo nel layout di `/app`: la memoria per tutte le pagine dell'app.
  - Le domande al database in `queries.ts`: `overviewQuery` (sopralluoghi, preventivi, profilo prezzi, attività libere: Home, Attività, Clienti), `searchQuery`, `meQuery`, `sentCountQuery`, `ratedQuery`, `logoQuery`, `clientsQuery`, `catalogQuery`, `urgentQuery` (numero rosso sulla barra).
  - `useRefreshData()` (`refresh.ts`): da chiamare dopo ogni modifica, al posto di `router.refresh()`. Segna la memoria da riaggiornare e ricarica le pagine ancora fatte dal server.
  - `Waiting` (`waiting.tsx`): cosa si vede quando non c'è ancora niente in memoria. Niente per 400 ms, poi il marchio tenue al centro; mai schede grigie.
- **Consuma**: client Supabase del browser (`lib/supabase/browser.ts`, protetto dalle RLS); `stato/rows.ts` (`fetchOverviewRows`, `overviewFrom`) e `documento/rows.ts` (conversione delle righe), che girano sia sul server sia sul telefono.

## Come funziona

- Libreria TanStack Query. Ogni schermata (`stato/home-screen.tsx`, `stato/tasks-screen.tsx`, `clients/clients-screen.tsx`, `listino/catalog-screen.tsx`) legge con `useQuery` e mostra subito quello che c'è in memoria; chiede al database se è cambiato qualcosa all'apertura (dopo 5 secondi dall'ultima volta), al ritorno nell'app e al ritorno della rete.
- La pagina (`app/app/.../page.tsx`) è solo il guscio fisso: titolo, pulsante Impostazioni, barra in basso, banner della prova (che resta sul server perché dipende da un'impostazione solo del server). Next.js lo prepara una volta per tutti.
- In memoria si tengono le **righe del database**, non i conti: i conti (`buildOverview`) si rifanno a ogni disegno con l'ora di adesso, così scadenze e "Da sollecitare" sono sempre giusti.
- La memoria si salva nel telefono (IndexedDB, database `dexsite-memoria`, separato dalla coda dei vocali) e dura una settimana. Si salva insieme all'id dell'account (`persister.ts`): alla riapertura si usa solo se chi è dentro è lo stesso, altrimenti si cancella.
- All'uscita (`auth/logout-button.tsx`) e a ogni cambio di account (`onAuthStateChange` nel provider) la memoria si svuota e si cancella dal telefono.
- La Home, finché un vocale è in elaborazione, ricontrolla da sola ogni 4 secondi.
- Gli indirizzi temporanei del logo (validi un'ora) restano in memoria al massimo 50 minuti e non si salvano nel telefono.

## Come si prova

1. Passa più volte tra Home, Attività, Clienti e Listino: la schermata compare subito piena, mai schede grigie.
2. Spunta un'attività, vai in Home e torna: la spunta c'è e il numero rosso sulla barra è giusto.
3. Chiudi del tutto l'app e riaprila: la Home compare subito con i dati di prima, poi si aggiorna.
4. Registra un vocale e torna in Home: la riga "in elaborazione" si aggiorna da sola.
5. Esci dall'account e rientra (anche con un altro account): non compare mai niente dell'account precedente.

Provato dall'utente sul telefono il 2026-12-11 (punto 1: "veloce, senza più la schermata").

## Decisioni rilevanti

- [Navigazione fluida: schermate sul telefono, dati in memoria sul telefono](../../DECISIONS.md#2026-12-10--navigazione-fluida-schermate-sul-telefono-dati-in-memoria-sul-telefono)

## Trappole note / attenzioni

- **Dati di un altro account**: coperto da `memoria/persister.test.ts` (account diverso, nessuno dentro, dopo l'uscita, dati rovinati).
- **Forma dei dati cambiata**: le chiavi delle domande contengono le colonne lette; per una modifica al database che cambia la forma delle righe si alza `CACHE_VERSION` in `query-client.ts`, e la memoria vecchia si butta.
- **Ora nel disegno della pagina**: Next.js prepara il guscio senza ora (`cacheComponents`); una schermata non deve leggere `new Date()` prima di avere i dati, e una domanda legge il giorno dentro la funzione, non nella chiave (vedi `urgentQuery`). Altrimenti la build si ferma.
- **Modifiche**: ogni componente che scrive dati chiama `useRefreshData()`; un nuovo componente che usa ancora `router.refresh()` lascia la memoria vecchia finché non scade.
- **Quanti dati**: `OVERVIEW_LIMIT` = 500 sopralluoghi con tutte le righe. Basta per anni di lavoro di un artigiano; oltre va alleggerito (meno colonne o paginazione). La ricerca in Home trova solo tra questi.
- Dopo una modifica fatta in un'altra schermata, la schermata mostra per un attimo il dato di prima e poi si aggiorna: niente aggiornamento "ottimistico" per ora.
