# Modulo: Memoria (navigazione fluida)

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Tiene sul telefono i dati delle schermate disegnate dal telefono, così compaiono subito e si aggiornano da sole in sottofondo, senza sagoma. Lo usano tutte le schermate dell'app (tappa 9-0): le 4 della barra in basso (Home, Attività, Clienti, Listino), le schede del sopralluogo e del cliente, Impostazioni con le sue pagine (Dati dell'impresa, Tariffe e ricarichi, Documento PDF, Aspetto), Statistiche e Nuovo cliente.

**Non fa**: lavoro completamente offline (le scritture vanno al database come prima; senza rete si vedono gli ultimi dati, non si salvano modifiche). Non copre le pagine dell'Abbonamento, che restano costruite dal server perché parlano con Stripe con chiavi segrete: mentre aspettano mostrano `Waiting` (il marchio), non una sagoma.

## Interfacce

- **Espone**:
  - `MemoryProvider` (`provider.tsx`), messo nel layout di `/app`: la memoria per tutte le pagine dell'app.
  - Le domande al database in `queries.ts`: `overviewQuery` (sopralluoghi, preventivi, profilo prezzi, attività libere: Home, Attività, Clienti), `searchQuery`, `meQuery`, `sentCountQuery`, `ratedQuery`, `logoQuery`, `clientsQuery` (con tutte le colonne della scheda del cliente), `catalogQuery`, `urgentQuery` (numero rosso sulla barra), `inspectionQuery(id)` (scheda del sopralluogo), `mediaQuery` (link di audio e foto), `prefetchInspection`, `ensureInspectionQuote`, `profileQuery` (tutto il profilo, per Impostazioni e le sue pagine), `sessionQuery` (id ed email dalla sessione salvata nel telefono).
  - In `prefetch.tsx`: `usePrefetchInspections(ids)` prepara in sottofondo le prime 10 schede di un elenco (`prefetch-plan.ts`), `InspectionLink` fa partire la scheda appena il dito si appoggia.
  - `useRefreshData()` (`refresh.ts`): da chiamare dopo ogni modifica, al posto di `router.refresh()`. Segna la memoria da riaggiornare e ricarica le pagine ancora fatte dal server.
  - `Waiting` (`waiting.tsx`): cosa si vede quando non c'è ancora niente in memoria. Niente per 400 ms, poi il marchio tenue al centro; mai schede grigie.
- **Consuma**: client Supabase del browser (`lib/supabase/browser.ts`, protetto dalle RLS); `stato/rows.ts` (`fetchOverviewRows`, `overviewFrom`) `documento/rows.ts` (conversione delle righe) e `documento/inspection-rows.ts` (lettura della scheda, preventivo, link firmati), che girano sia sul server sia sul telefono.

## Come funziona

- Libreria TanStack Query. Ogni schermata (`stato/home-screen.tsx`, `stato/tasks-screen.tsx`, `clients/clients-screen.tsx`, `listino/catalog-screen.tsx`) legge con `useQuery` e mostra subito quello che c'è in memoria; chiede al database se è cambiato qualcosa all'apertura (dopo 5 secondi dall'ultima volta), al ritorno nell'app e al ritorno della rete.
- La pagina (`app/app/.../page.tsx`) è solo il guscio fisso: titolo, pulsante Impostazioni, barra in basso, banner della prova (che resta sul server perché dipende da un'impostazione solo del server). Next.js lo prepara una volta per tutti.
- In memoria si tengono le **righe del database**, non i conti: i conti (`buildOverview`) si rifanno a ogni disegno con l'ora di adesso, così scadenze e "Da sollecitare" sono sempre giusti.
- La memoria si salva nel telefono (IndexedDB, database `dexsite-memoria`, separato dalla coda dei vocali) e dura una settimana. Si salva insieme all'id dell'account (`persister.ts`): alla riapertura si usa solo se chi è dentro è lo stesso, altrimenti si cancella.
- All'uscita (`auth/logout-button.tsx`) e a ogni cambio di account (`onAuthStateChange` nel provider) la memoria si svuota e si cancella dal telefono.
- La Home, finché un vocale è in elaborazione, ricontrolla da sola ogni 4 secondi.
- Gli indirizzi temporanei del logo (validi un'ora) restano in memoria al massimo 50 minuti e non si salvano nel telefono.
- **Scheda del sopralluogo** (`documento/inspection-screen.tsx`): una lettura con sopralluogo, vocali, righe, profilo, preventivo e foto in parallelo; il listino dalla memoria del Listino. La lettura non scrive mai niente, così si può fare in anticipo: il preventivo nasce (`ensureInspectionQuote`) solo quando la scheda si apre davvero. Con un vocale in elaborazione ricontrolla da sola ogni 3 secondi. Se il sopralluogo non c'è più: "Sopralluogo non trovato".
- **Link di audio (10 minuti) e foto (un'ora)**: chiesti a parte, solo in memoria, rinnovati ogni 5 minuti; le foto compaiono un attimo dopo il resto se il link non è già pronto.
- **In anticipo**: la Home prepara le schede dei 10 lavori più recenti e la scheda del cliente quelle dei suoi lavori, una alla volta quando il telefono è libero, saltando quelle in memoria da meno di 2 minuti. Le schede preparate restano salvate nel telefono.
- **Scheda del cliente** (`clients/client-screen.tsx`): niente lettura propria, il cliente viene da `clientsQuery` e i lavori da `overviewQuery`.
- **Impostazioni** (`tu/settings-screens.tsx`): un solo `profileQuery` per la pagina e le quattro sottopagine, preparato dalla Home. I moduli prendono i valori una volta, quando si aprono: un aggiornamento in sottofondo non cancella quello che si sta scrivendo. La riga Abbonamento la costruisce il server (`abbonamento/subscription-row.tsx`, dipende da `BILLING_ENABLED`) e arriva un attimo dopo; il numero di versione lo scrive Next.js quando prepara la pagina.
- **Statistiche** (`stato/stats-screen.tsx`) da `overviewQuery`; **Nuovo cliente** (`clients/new-client-screen.tsx`) con `?assegna=` prende nome e indirizzo detti nel vocale da `inspectionQuery`.
- Non c'è più una sagoma delle pagine. L'unica animazione di attesa rimasta (`.sk-line`) è nel riquadro "Sto leggendo il vocale…" della scheda, e mostra l'AI che lavora.

## Come si prova

1. Passa più volte tra Home, Attività, Clienti e Listino: la schermata compare subito piena, mai schede grigie.
2. Spunta un'attività, vai in Home e torna: la spunta c'è e il numero rosso sulla barra è giusto.
3. Chiudi del tutto l'app e riaprila: la Home compare subito con i dati di prima, poi si aggiorna.
4. Registra un vocale e torna in Home: la riga "in elaborazione" si aggiorna da sola.
5. Esci dall'account e rientra (anche con un altro account): non compare mai niente dell'account precedente.
6. Dalla Home tocca un lavoro (anche uno mai aperto tra i primi 10): la scheda compare subito; totali, margine e avvisi uguali a prima.
7. Nella scheda cambia stato o prezzo e torna in Home: è già aggiornato.
8. Registra un vocale nella scheda: le righe compaiono da sole a elaborazione finita.
9. Ascolta un vocale, apri una foto; da Clienti apri un cliente e un suo lavoro: compaiono subito.
10. Apri Impostazioni ed entra in ogni voce: tutto compare subito. Cambia un dato dell'impresa e il fondo in Aspetto: si applicano subito, anche in Home.
11. Apri Statistiche; da Clienti tocca + e, da un sopralluogo da assegnare, Nuovo cliente: nome e indirizzo del vocale già scritti.

Provato dall'utente sul telefono il 2026-12-11: pezzo 1 ("veloce, senza più la schermata") e pezzo 2 ("a posto tutto") e pezzo 3 ("funziona tutto").

## Decisioni rilevanti

- [Navigazione fluida: schermate sul telefono, dati in memoria sul telefono](../../DECISIONS.md#2026-12-10--navigazione-fluida-schermate-sul-telefono-dati-in-memoria-sul-telefono)

## Trappole note / attenzioni

- **Dati di un altro account**: coperto da `memoria/persister.test.ts` (account diverso, nessuno dentro, dopo l'uscita, dati rovinati).
- **Forma dei dati cambiata**: le chiavi delle domande contengono le colonne lette; per una modifica al database che cambia la forma delle righe si alza `CACHE_VERSION` in `query-client.ts`, e la memoria vecchia si butta.
- **Ora nel disegno della pagina**: Next.js prepara il guscio senza ora (`cacheComponents`); una schermata non deve leggere `new Date()` prima di avere i dati, e una domanda legge il giorno dentro la funzione, non nella chiave (vedi `urgentQuery`). Altrimenti la build si ferma.
- **Preventivi creati in anticipo**: la lettura della scheda (`fetchInspectionRows`) non deve mai scrivere, perché la Home la fa per 10 lavori a ogni apertura; se scrivesse, ogni lavoro elencato si ritroverebbe un preventivo mai aperto.
- **Link scaduti**: `mediaQuery` ha `meta: { persist: false }`; un link firmato salvato nel telefono sarebbe scaduto alla riapertura.
- **Modifiche**: ogni componente che scrive dati chiama `useRefreshData()`; un nuovo componente che usa ancora `router.refresh()` lascia la memoria vecchia finché non scade.
- **Quanti dati**: `OVERVIEW_LIMIT` = 500 sopralluoghi con tutte le righe. Basta per anni di lavoro di un artigiano; oltre va alleggerito (meno colonne o paginazione). La ricerca in Home trova solo tra questi.
- Dopo una modifica fatta in un'altra schermata, la schermata mostra per un attimo il dato di prima e poi si aggiorna: niente aggiornamento "ottimistico" per ora.
