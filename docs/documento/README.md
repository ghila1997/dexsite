# Modulo: Documento sopralluogo (con Estrazione e Job asincroni)

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Il documento vivo di un sopralluogo: righe divise in tre zone (Contesto, Lavori — le voci di preventivo —, Attività) che si aggiornano a ogni vocale e che l'artigiano corregge a mano. Comprende la trascrizione (Deepgram), l'estrazione (OpenAI), il merge nel documento e lo stato di elaborazione di ogni vocale. NON fa: preventivo per il cliente, PDF, promemoria delle attività, ambienti come entità a sé (l'ambiente è un testo facoltativo sulla riga). Prezzi, abbinamento al listino e margine sono descritti in [docs/listino/README.md](../listino/README.md).

## Interfacce

- **Espone**: tabella `inspection_items`; colonne di elaborazione su `voice_notes` (`status`, `transcript`, `error`, `claimed_at`, `processed_at`); rotta `POST /api/voice-notes/[id]/process`; componenti `DocumentView`, `NoteStatus`, `AutoRefresh`; logica pura in `src/modules/documento/` (`merge.ts`, `group.ts`, `order.ts`, `prompt.ts`, `process.ts`, `eval-cases.ts`); prova con l'AI vera `npm run eval:ai` (`extraction.eval.ts`).
- **Consuma**: Sopralluogo (i vocali e il bucket `audio`), Tenancy, Deepgram, OpenAI.

## Come funziona

1. Dopo l'invio di un vocale, il browser chiama la rotta di elaborazione, un vocale alla volta e in ordine di registrazione.
2. La rotta (con i permessi dell'utente, quindi sotto RLS) **prende in carico il vocale in modo atomico** (`pending` o `error`, oppure `transcribing`/`extracting` fermo da più di 5 minuti), poi: link firmato all'audio, trascrizione Deepgram (`nova-3`, italiano), salvataggio della trascrizione, estrazione OpenAI (JSON a schema rigido), piano di merge, applicazione, stato `done`. Se un passo fallisce lo stato diventa `error` con un messaggio breve.
3. Un nuovo tentativo riparte da dove si era fermato: se la trascrizione c'è già non si ritrascrive.
4. **Merge non distruttivo** (`planMerge`): l'AI può solo aggiungere righe o aggiornare righe esistenti. Mai cancellare. Una riga eliminata a mano lascia una traccia in `removed_items` (zona + titolo normalizzato, `removedKey`): l'AI non la ricrea dai vocali successivi (stessa zona e stesso titolo; un titolo detto in modo diverso passa). Le righe `touched` (modificate, spostate o riordinate a mano) non si aggiornano mai; il documento si ricarica dopo la risposta dell'AI per intercettare modifiche fatte nel frattempo, e l'aggiornamento ha la condizione `touched = false`. I duplicati (stessa zona, titolo e ambiente) non si aggiungono; i collegamenti a righe inesistenti si scartano; massimo 40 righe per vocale. Il merge non cambia mai quantità e unità scritte dall'AI. L'AI non inventa prezzi: può solo riportare un prezzo detto esplicitamente (`spoken_price`, un suggerimento) e indicare una voce del listino (`catalog_item_id` o `catalog_guess_id`).
5. **Istruzione all'AI** (`prompt.ts`): la parte fissa va come messaggio `developer` (prima, così OpenAI la tiene in cache); documento, ambienti, listino e trascrizione vanno nel messaggio utente, ciascuno nel suo tag, con la trascrizione in fondo. Per ogni voce l'AI indica anche il tipo (`kind`: lavoro a misura, materiale, manodopera a tempo, spesa; nel dubbio lavoro a misura), il **materiale compreso** (`included_material`: un materiale nominato come caratteristica del lavoro resta nella riga del lavoro; diventa una riga sua solo se se ne dice la quantità o che va a parte; nel dubbio resta nel lavoro; con il solo "materiale compreso" vale "compreso" e la riga ha l'interruttore acceso senza nome) e, quando usa il nome del listino come titolo, le parole dette (`said`, salvate in `spoken_title` solo se diverse dal titolo). Nome del cliente e indirizzo del cantiere non diventano note né voci (li legge l'elaborazione a parte). Regole principali: una riga per ogni combinazione distinta di cosa, variante e ambiente, con la quantità dentro la riga; **tempo di lavoro** con un ordine esplicito: tempo per l'insieme di più lavori = una voce "Manodopera"; tempo per un lavoro = quantità di quella voce, con pezzi e misure nel dettaglio; altrimenti misura o pezzi. L'unità è quella detta, mai convertita; se serve un conto (persone, settimane, mesi) la quantità resta vuota e il tempo detto va nel dettaglio. Le descrizioni dei campi stanno nello schema JSON.
6. **Ambiente facoltativo**: se non viene detto resta vuoto. L'elenco degli ambienti già presenti si passa all'AI perché riusi gli stessi nomi, e il merge uniforma le maiuscole. In pagina il raggruppamento è una scelta dell'utente ("Raggruppa per: nessuno / ambiente", predefinito nessuno); con il raggruppamento per ambiente le righe senza ambiente stanno in "Generale" e su/giù spostano la riga solo dentro il suo gruppo. La scelta non è ancora ricordata tra una visita e l'altra.
7. La pagina si aggiorna da sola finché ci sono vocali in elaborazione (`AutoRefresh`); un vocale rimasto `pending` riparte da solo all'apertura.
8. Modelli e chiavi: `DEEPGRAM_API_KEY` e `OPENAI_API_KEY` solo lato server (variabili sensibili su Vercel); `DEEPGRAM_MODEL` e `OPENAI_MODEL` opzionali (predefiniti `nova-3` e `gpt-5.4-mini`).

## Interfaccia

La scheda del sopralluogo ha cinque schede (Lavori, Attività, Note, Foto, Vocali; Note sono le righe della zona Contesto), sotto il riepilogo economico del [preventivo](../preventivo/README.md). Ogni riga di Lavori ha a sinistra il **numero con cui compare nel PDF** (`lineNumbers` del preventivo, nell'ordine dei gruppi della vista scelta: "la 3" è la stessa riga per l'artigiano e per il cliente); le righe che non vanno al cliente (interne, escluse, manodopera senza ore) hanno "–". Poi titolo, una riga di sintesi (tipo scritto: Manodopera, Manodopera + materiale, Materiale, Spesa; quantità × prezzo unitario, es. "3 pz × 55,00 €" o "6 h × 40,00 €/h"; ambiente; dettaglio), il materiale compreso ("Materiale: …", se ha un nome), l'importo, e sotto solo gli avvisi in colore (tra cui "senza ricarico": materiale rivenduto al prezzo d'acquisto perché in Profilo › Prezzi manca il ricarico; il prezzo d'acquisto non si ripete sulla riga, sta nella scheda) e le etichette "interna" ed "esclusa" (cambiano cosa vede il cliente). "Dal listino", "fuori listino" e "modificata" non si mostrano; il "Dal listino: …?" con Collega / Ignora resta sulla riga perché chiede una decisione. Un tocco apre un pannello dal basso (`<dialog>` nativo), con il numero nel titolo, i campi e le azioni: Su, Giù, Escludi, Salva nel listino o Scollega dal listino, Tipo, Sposta in, Prezzi dal listino, e sotto «Dettato: …» con le parole dette se la riga è abbinata al listino; per la manodopera l'interruttore "Con materiale" e, acceso, "Quanto spendi di materiale (€, in tutto)" (salvato per unità: totale ÷ quantità, a corpo senza quantità; a ore o giornate servono prima le ore, `material-cost.ts`) e "Quale materiale (facoltativo)"; spento, la manodopera non ha costo. Il materiale ha "Acquisto €/unità" (obbligatorio per inviare), la spesa "Costo €/unità". Un prezzo al cliente sotto il costo del materiale non si salva ("andresti in perdita"). Le righe di prima con un costo del materiale aprono con l'interruttore acceso. Un link `#item-…` (dagli avvisi del preventivo) apre la scheda giusta e porta alla riga, una volta sola.

**Aggiungere a mano** (`add-sheet.tsx`, `add-search.ts`): il + verde fisso in basso a destra, sopra la barra, apre un pannello di ricerca.
- Voci: cerca nel listino per nome e sinonimi (prima chi comincia con la parola, poi chi contiene tutte le parole; senza testo tutto il listino in ordine), scorciatoie "+ Giornate" e "+ Ore" con la tariffa, "Aggiungi «…» com'è" per una riga libera.
- Poi un passo solo: quantità con − e + (parte da 1), stanza scelta tra quelle già usate o "+ Altra", anteprima del totale della riga; per la riga libera anche unità, prezzo e "Salva anche nel listino".
- Attività e Note: solo il testo.
- La riga nuova va in cima (`sort_order` sotto il minimo) ed è "toccata a mano", quindi i vocali non la sovrascrivono.

## Come si prova

1. Apri un sopralluogo e registra: "in cucina 3 prese, 1 schuko e 2 bipasso, poi un faretto nel soggiorno, devo chiedere conferma del colore".
2. Nel riquadro sotto il totale lo stato passa da trascrizione ad aggiornamento, poi il riquadro sparisce; le righe compaiono nelle schede Voci, Attività e Contesto. La trascrizione è nella scheda "Vocali".
3. Tocca una riga: si apre il pannello dal basso. Modifica una quantità, salva e registra un secondo vocale: la modifica resta.
4. Dal pannello sposta una riga in un'altra zona, escludila, riordinala (Su/Giù); segna un'attività come fatta (casella sulla riga) o collegala a una voce con "blocca il prezzo".
5. Test del database: [supabase/tests/rls_document.sql](../../supabase/tests/rls_document.sql), deve finire con `OK` (eseguito il 2026-12-05).

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Documento vivo a tre zone", "Merge del documento non distruttivo", "Elaborazione dei vocali con rotta server e stato nel database", "Modello a computo: voci neutre, prezzi dal listino" e "Raggruppamento facoltativo e prezzo per gruppo".

## Trappole note / attenzioni

- **Qualità dell'estrazione**: misurata con `npm run eval:ai` (12 frasi, 3 risposte ciascuna, passa con 2 su 3; usa `OPENAI_API_KEY` di `.env.local`, fuori da `npm test` e dalla CI). Il 2026-12-06: 34 risposte giuste su 36; incerti "pezzi e tempo" (a volte una riga Manodopera a parte) e "attività che blocca il prezzo". Va rilanciata a ogni modifica dell'istruzione o del modello. Le frasi di prova non devono comparire negli esempi dell'istruzione: lo controlla `prompt.test.ts`.
- **Doppioni di titolo**: se l'AI scrive due righe con lo stesso titolo e ambiente (es. "Posa parquet" in mq e in giornate) il merge tiene solo la prima. L'istruzione chiede una voce per lavoro proprio per questo.
- **Errori di trascrizione** (es. "schuko" sentito "asciugo") si correggono a mano dalla riga; il glossario e le parole chiave di Deepgram sono da fare (non verificato che `keyterm` funzioni con `nova-3` in italiano).
- Nessuna coda dedicata: l'elaborazione sta dentro una richiesta (massimo 60 secondi) avviata dal browser. Se il telefono resta senza rete dopo l'invio, il vocale resta `pending` e riparte alla riapertura.
- Nessun limite di costo né di frequenza per utente sulle chiamate ai provider: un utente può solo rielaborare i propri vocali in errore o in sospeso, ma non c'è un tetto.
- Il client Supabase lato server legge l'ora (`Date.now`): in `src/lib/supabase/server.ts` si chiama `connection()` prima, altrimenti la prefetch parziale di Next.js 16 produce errori nei log.
- I vocali della tappa 3, rimasti `pending`, partono da soli quando si apre quel sopralluogo.
- Test: `merge.test.ts` (non sovrascrivere, duplicati, collegamenti, ambienti, listino e unità, tempi intatti), `group.test.ts`, `order.test.ts`, `prompt.test.ts`, `process.test.ts` (stati, errori, ripresa, ricarico del documento), `providers.test.ts`, `route.test.ts`. Le chiamate vere ai provider sono state provate a mano il 2026-12-05.

## Note

La scheda Contesto si chiama **Note**. Ogni nota ha "A cosa si riferisce" (un ambiente o tutto il lavoro) e "Chi la legge" (Solo io / Il cliente, default Solo io). Vedi DECISIONS.md, "Note a tre livelli".
