# Modulo: Documento sopralluogo (con Estrazione e Job asincroni)

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Il documento vivo di un sopralluogo: righe divise in tre zone (Contesto, Voci di preventivo, Attività) che si aggiornano a ogni vocale e che l'artigiano corregge a mano. Comprende la trascrizione (Deepgram), l'estrazione (OpenAI), il merge nel documento e lo stato di elaborazione di ogni vocale. NON fa: preventivo per il cliente, PDF, promemoria delle attività, ambienti come entità a sé (l'ambiente è un testo facoltativo sulla riga). Prezzi, abbinamento al listino e margine sono descritti in [docs/listino/README.md](../listino/README.md).

## Interfacce

- **Espone**: tabella `inspection_items`; colonne di elaborazione su `voice_notes` (`status`, `transcript`, `error`, `claimed_at`, `processed_at`); rotta `POST /api/voice-notes/[id]/process`; componenti `DocumentView`, `NoteStatus`, `AutoRefresh`; logica pura in `src/modules/documento/` (`merge.ts`, `group.ts`, `order.ts`, `prompt.ts`, `process.ts`).
- **Consuma**: Sopralluogo (i vocali e il bucket `audio`), Tenancy, Deepgram, OpenAI.

## Come funziona

1. Dopo l'invio di un vocale, il browser chiama la rotta di elaborazione, un vocale alla volta e in ordine di registrazione.
2. La rotta (con i permessi dell'utente, quindi sotto RLS) **prende in carico il vocale in modo atomico** (`pending` o `error`, oppure `transcribing`/`extracting` fermo da più di 5 minuti), poi: link firmato all'audio, trascrizione Deepgram (`nova-3`, italiano), salvataggio della trascrizione, estrazione OpenAI (JSON a schema rigido), piano di merge, applicazione, stato `done`. Se un passo fallisce lo stato diventa `error` con un messaggio breve.
3. Un nuovo tentativo riparte da dove si era fermato: se la trascrizione c'è già non si ritrascrive.
4. **Merge non distruttivo** (`planMerge`): l'AI può solo aggiungere righe o aggiornare righe esistenti. Mai cancellare. Le righe `touched` (modificate, spostate o riordinate a mano) non si aggiornano mai; il documento si ricarica dopo la risposta dell'AI per intercettare modifiche fatte nel frattempo, e l'aggiornamento ha la condizione `touched = false`. I duplicati (stessa zona, titolo e ambiente) non si aggiungono; i collegamenti a righe inesistenti si scartano; massimo 40 righe per vocale. L'AI non inventa prezzi: può solo riportare un prezzo detto esplicitamente (`spoken_price`, un suggerimento) e indicare una voce del listino (`catalog_item_id` o `catalog_guess_id`).
5. **Granularità**: una riga per ogni combinazione distinta di cosa, variante e ambiente, con la quantità dentro la riga (non una riga per pezzo).
6. **Ambiente facoltativo**: se non viene detto resta vuoto. L'elenco degli ambienti già presenti si passa all'AI perché riusi gli stessi nomi, e il merge uniforma le maiuscole. In pagina il raggruppamento è una scelta dell'utente ("Raggruppa per: nessuno / ambiente", predefinito nessuno); con il raggruppamento per ambiente le righe senza ambiente stanno in "Generale" e su/giù spostano la riga solo dentro il suo gruppo. La scelta non è ancora ricordata tra una visita e l'altra.
7. La pagina si aggiorna da sola finché ci sono vocali in elaborazione (`AutoRefresh`); un vocale rimasto `pending` riparte da solo all'apertura.
8. Modelli e chiavi: `DEEPGRAM_API_KEY` e `OPENAI_API_KEY` solo lato server (variabili sensibili su Vercel); `DEEPGRAM_MODEL` e `OPENAI_MODEL` opzionali (predefiniti `nova-3` e `gpt-5.4-mini`).

## Come si prova

1. Apri un sopralluogo e registra: "in cucina 3 prese, 1 schuko e 2 bipasso, poi un faretto nel soggiorno, devo chiedere conferma del colore".
2. Sotto "Vocali" lo stato passa da trascrizione ad aggiornamento a "Elaborato"; compaiono le righe nelle tre zone, la trascrizione è aprendo "Trascrizione".
3. Modifica una quantità e registra un secondo vocale: la modifica resta.
4. Sposta una riga in un'altra zona, escludila, riordinala; segna un'attività come fatta o collegala a una voce con "blocca il prezzo".
5. Test del database: [supabase/tests/rls_document.sql](../../supabase/tests/rls_document.sql), deve finire con `OK` (eseguito il 2026-12-05).

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Documento vivo a tre zone", "Merge del documento non distruttivo", "Elaborazione dei vocali con rotta server e stato nel database", "Modello a computo: voci neutre, prezzi dal listino" e "Raggruppamento facoltativo e prezzo per gruppo".

## Trappole note / attenzioni

- **Qualità dell'estrazione non misurata.** È stata valutata a occhio su pochi esempi. Prima di ogni modifica al prompt o al modello serve un insieme di prova con trascrizioni vere (roadmap, tappa 5).
- **Errori di trascrizione** (es. "schuko" sentito "asciugo") si correggono a mano dalla riga; il glossario e le parole chiave di Deepgram sono da fare (non verificato che `keyterm` funzioni con `nova-3` in italiano).
- Nessuna coda dedicata: l'elaborazione sta dentro una richiesta (massimo 60 secondi) avviata dal browser. Se il telefono resta senza rete dopo l'invio, il vocale resta `pending` e riparte alla riapertura.
- Nessun limite di costo né di frequenza per utente sulle chiamate ai provider: un utente può solo rielaborare i propri vocali in errore o in sospeso, ma non c'è un tetto.
- Il client Supabase lato server legge l'ora (`Date.now`): in `src/lib/supabase/server.ts` si chiama `connection()` prima, altrimenti la prefetch parziale di Next.js 16 produce errori nei log.
- I vocali della tappa 3, rimasti `pending`, partono da soli quando si apre quel sopralluogo.
- Test: `merge.test.ts` (non sovrascrivere, duplicati, collegamenti, ambienti), `group.test.ts`, `order.test.ts`, `prompt.test.ts`, `process.test.ts` (stati, errori, ripresa, ricarico del documento), `providers.test.ts`, `route.test.ts`. Le chiamate vere ai provider sono state provate a mano il 2026-12-05.
