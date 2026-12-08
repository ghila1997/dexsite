# Modulo: Stato, attività e statistiche

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Dire come va ogni lavoro (stato del preventivo), mettere in una sezione sola le cose da fare (attività) e contare come va l'anno (statistiche). NON fa: inviare il preventivo (lo fa [Invio](../invio/README.md), che porta lo stato a "Inviato" da solo), attività senza sopralluogo, notifiche o promemoria fuori dall'app, scelta del periodo delle statistiche (solo l'anno in corso).

## Interfacce

- **Espone**: pagine `/app` (Home: lavori divisi per giorno con ricerca e Filtri sopra l'elenco, striscia del mese), `/app/attivita`, `/app/statistiche`; colonne `quotes.status`, `sent_at`, `decided_at`, `lost_reason`; in `src/modules/stato/`: `status.ts` (stati, motivi, `needsFollowUp`, `statusPatch`), `overview.ts` (`buildOverview`, `computeStats`), `server.ts` (`loadOverview`, `searchInspections`), `title.ts` (titolo del lavoro: provvisorio, pulizia, prompt e schema per l'AI), `title-job.ts` (`generateJobTitle`, `titleIfMissing`), `TitleEdit`, `HomeTools`, `home-href.ts` (`HOME_FILTERS`, `parseHomeFilter`, `homeHref`); colonne `inspections.title`, `title_source`; funzioni nel database `search_inspections(q)` e `set_inspection_title(id, title, source)`; `POST /api/inspections/[id]/title`; `QuoteStatusControl`, `NewInspectionButton`, `TaskTick`, `StatusPill`.
- **Consuma**: OpenAI (`suggestTitle` in `lib/openai.ts`), Preventivo (`buildClientQuote`, `internalTotals`: stessi totali della scheda del sopralluogo), Documento (le righe della zona Attività), Clienti (telefono, cantieri), Tenancy (RLS).

## Come funziona

- **Stati del preventivo**: Bozza → Inviato → Accettato oppure Rifiutato (con motivo: prezzo, tempi, nessuna risposta, rimandato, altro). Si cambiano dalla scheda del sopralluogo ("Stato", in cima al riquadro del totale) o vanno da soli a "Inviato" quando si condivide il PDF; passando di stato date e motivo si aggiornano insieme (`statusPatch`) e il database rifiuta un motivo su un preventivo non perso. Un sopralluogo senza preventivo vale "Da preparare". Lo stato riguarda il preventivo, non il sopralluogo (aperto/chiuso dice solo se si possono ancora aggiungere vocali).
- **Follow-up non è uno stato**: un preventivo inviato da almeno 7 giorni (`FOLLOW_UP_DAYS`) senza risposta compare in "Da sollecitare" (filtro della Home e Attività) con Chiama, WhatsApp e "Segna l'esito". Si calcola dalla data di invio, nessuno deve ricordarsi di spostarlo.
- **Eliminare e riaprire** (`remove.ts`): sopralluogo, cliente, vocale e riga. Ordine fisso: file audio e foto, poi righe (cascata nel database); errori in italiano pronti da mostrare; `summarize*` e `*Lines` scrivono cosa sparisce per la conferma. Conferme e menu «⋯» con `ActionMenu` / `ConfirmButton` (`modules/aspetto/action-pop.tsx`).
- **Foglio PDF sulle righe della Home**: a destra di importo e stato, solo se il preventivo ha un importo. Bozza: l'anteprima com'è adesso; inviato, accettato o rifiutato: la versione partita. Non assegna il numero.
- **Da assegnare** (in cima alla Home): i sopralluoghi nati dal microfono senza cliente; fuori dall'elenco e dai filtri finché non si assegnano.
- **Home**: in alto il saluto e il nome dell'impresa (o "Cantiere"), a destra il tasto tondo del profilo con le iniziali dell'impresa (`ProfileLink`, porta a "Profilo"). Sotto, la **striscia del mese** su una riga (mese · accettati · in attesa, porta alle Statistiche). Poi **ricerca e Filtri** sulla stessa riga, subito sopra l'elenco (`HomeTools`): Filtri si apre dal pulsante e propone Tutti, Bozza, Inviato, Accettato, Rifiutato e Da sollecitare, ognuno con il suo numero; il filtro scelto sta nell'indirizzo (`?stato=`, `sollecitare` per i preventivi da sollecitare), il pulsante diventa color accento e sopra l'elenco compare un'etichetta con la X per toglierlo. I lavori sono divisi in Oggi / Questa settimana / Prima (giorni di calendario a Roma, `dayGroup`). Ogni riga: cliente, poi il titolo del lavoro, poi giorno a parole · via; a destra importo (se c'è) e stato. Aperto e ancora da preparare: pillola "In corso". Senza voci né vocali: riga attenuata "Nessuna riga". "Vocale in elaborazione" se serve.
- **Ricerca** (campo sopra l'elenco): "Cerca cliente, lavoro o via". Cerca mentre si scrive (pausa di 350 ms) mettendo `?q=` nell'indirizzo, così si somma al filtro di stato; la X svuota. La fa il database (`search_inspections`): ogni parola (massimo 6) deve comparire nel nome del cliente, nell'indirizzo dei lavori, nel titolo o in una voce (titolo o stanza); maiuscole indifferenti, `%` e `_` non sono jolly; con i permessi di chi cerca, quindi solo i propri sopralluoghi. Cercando, anche quelli da assegnare stanno nell'elenco e la striscia del mese si nasconde.
- **Titolo del lavoro** ("Rifacimento bagno", "Impianto elettrico"): lo propone l'AI leggendo tutti i vocali e tutte le voci, non solo il primo, quando si prepara l'invio se manca (`titleIfMissing`, dopo la risposta; anche `POST /api/inspections/[id]/title`). Mentre manca si vede un titolo provvisorio (in grigio, in cima alla scheda e negli elenchi), senza AI: le due stanze più citate e la voce che vale di più ("Bagno, cucina · Piastrelle"). Un errore dell'AI lascia il provvisorio e non blocca niente. Si cambia toccandolo in cima alla scheda del sopralluogo, seconda delle tre righe (cliente, lavoro, indirizzo · data · stato; ognuna su una riga sola, troncata se lunga) (`TitleEdit`; Invio o uscire dal campo salvano, Esc annulla, vuoto lo toglie): scritto a mano (`title_source = 'user'`) l'AI non lo tocca più. Si vede in Home, nella pagina cliente e nelle Attività; non nel PDF.
- **Attività**: tre viste in una pagina: "Da sollecitare" (calcolate), "Dai sopralluoghi" (la zona Attività dei sopralluoghi, con spunta che si salva subito; l'etichetta "blocca il prezzo" resta) e "Fatte" (`?vista=fatte`). Il numero per WhatsApp usa le cifre del telefono del cliente; un numero italiano senza prefisso prende il 39.
- **Statistiche**: lavori presi dell'anno in euro (imponibile, IVA esclusa) con margine stimato, percentuale accettati su accettati + persi, in attesa (tutti gli inviati senza risposta), giorni medi di risposta, lavoro medio, motivi dei persi. Contano i preventivi con risposta dal 1° gennaio. Visibili solo all'utente.
- **Un solo calcolo**: `loadOverview` legge sopralluoghi (con righe e vocali), preventivi e profilo con tre richieste in parallelo e `buildOverview` calcola i totali con le stesse funzioni della scheda: stesso numero ovunque. Legge fino a 60 sopralluoghi in Home, 200 nelle Attività, 500 nelle Statistiche.

## Come si prova

1. Microfono al centro della barra in basso → detta "sono da <cliente che esiste> in <via>, …" → Fine: si apre il sopralluogo e dopo l'elaborazione è già suo (cliente in cima alla scheda; si corregge da «⋯» › Cambia cliente). Con un cliente non detto: "Cliente" → "Scegli il cliente" (vedi [Sopralluogo](../sopralluogo/README.md)).
2. Apri un sopralluogo: "Stato" → Inviato (oppure invia il PDF dal pannello "Invia al cliente"). Torna in Home: la riga dice "Inviato" e il filtro "Inviato" la mostra.
3. Segna un altro come Rifiutato: chiede il motivo. Segnane uno Accettato: la striscia del mese mostra l'importo.
4. Attività: spunta un'attività (cerchio verde, resta dopo il ricaricamento); "Fatte" la mostra.
5. Il follow-up dopo 7 giorni: nel database, `update quotes set sent_at = now() - interval '8 days' where status = 'sent'` su un preventivo di prova → compare nel filtro "Da sollecitare" della Home e in Attività.
6. Ricerca: campo sopra l'elenco in Home → scrivi due parole (es. il nome del cliente e "bagno") → restano solo i lavori che le hanno tutte; prova anche con un filtro acceso (Filtri → Inviato): restano tutti e due; la X sull'etichetta toglie il filtro.
7. Titolo: prepara l'invio di un sopralluogo con qualche voce → dopo qualche secondo il titolo provvisorio (grigio) diventa quello dell'AI. Toccalo in cima alla scheda, riscrivilo, Invio: resta anche dopo un nuovo invio.
8. Test: `status.test.ts` (stati, follow-up, date rotte, coerenza di date e motivo, gruppi per giorno a cavallo della mezzanotte), `overview.test.ts` (statistiche; righe della Home: titolo, vuoto, aperto), `title.test.ts` (titolo provvisorio, pulizia, messaggi per l'AI, risposta non valida, titolo a mano mai sovrascritto); `supabase/tests/rls_inspections.sql` (titolo solo con la funzione e anche a sopralluogo chiuso, l'AI non sovrascrive il titolo a mano, B non cambia né trova i sopralluoghi di A, ricerca con ogni parola e `%` non jolly, anonimo escluso).

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Stato del preventivo, attività e statistiche".

## Trappole note / attenzioni

- Il preventivo nasce alla prima apertura della scheda: finché nessuno la apre, il lavoro non ha riga in `quotes` e vale "Bozza".
- "Inviato" scatta da solo solo se il PDF parte dal pannello dell'app; se l'artigiano manda il preventivo in altro modo lo segna a mano, altrimenti "Da sollecitare" e le statistiche non lo vedono.
- I totali delle statistiche usano i prezzi fissati sul preventivo quando è uscito da "Bozza" (vedi [Preventivo](../preventivo/README.md)): cambiare il listino non sposta i lavori già presi.
- Le colonne `status`, `sent_at`, `decided_at`, `lost_reason` sono modificabili solo con `grant update` per colonna (migrazione `20261206150000_quote_status.sql`): una colonna nuova da cambiare dall'app va aggiunta lì.
- Il titolo non si scrive con un `update` sulla tabella: la policy di modifica vale solo per i sopralluoghi aperti, e l'AI lo scrive proprio alla chiusura. Passa sempre da `set_inspection_title` (solo il proprio sopralluogo, solo il titolo, l'AI rifiutata se il titolo è dell'utente).
- Il titolo dell'AI arriva dopo la chiusura: la scheda si aggiorna da sola quando arriva, la Home lo mostra alla prossima apertura.
- "Quest'anno" è l'unico periodo; il margine delle statistiche usa il costo orario del profilo (senza, il margine conta solo i materiali).
