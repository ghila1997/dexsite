# Modulo: Listino (e prezzi sulle righe)

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Il listino personale dell'artigiano (voci con prezzo d'acquisto, prezzo di vendita facoltativo, unità e sinonimi), che parte vuoto e cresce con l'uso; le tariffe al cliente e il costo orario nel profilo; il prezzo effettivo di ogni riga del documento; l'abbinamento delle voci estratte al listino. NON fa: il preventivo per il cliente, IVA, sconto e totali (modulo [Preventivo](../preventivo/README.md)), PDF, materiali composti, import da Excel.

## Interfacce

- **Espone**: pagina `/app/listino` (manodopera e voci); tabella `catalog_items` (`name`, `unit`, `price`, `material_cost`, `synonyms`); colonne `profiles.hourly_rate`, `daily_rate`, `hourly_cost` e su `inspection_items` `catalog_item_id`, `catalog_guess_id`, `unit_price`, `material_cost`, `spoken_price`; logica pura in `src/modules/listino/` (`synonyms.ts`, `units.ts`) e `src/modules/prezzi/` (`pricing.ts`, `calc.ts`, `format.ts`).
- **Consuma**: Documento sopralluogo (righe, estrazione), Tenancy.

## Come funziona

- **Voce di listino**: nome (unico per utente, maiuscole e spazi a parte), prezzo d'acquisto per unità, unità, prezzo di vendita facoltativo (vuoto = acquisto + ricarico del profilo), sinonimi ("detta anche").
- **Manodopera nel profilo** (in Tu › Prezzi): tariffa a ora e tariffa a giornata, facoltative e indipendenti; costo orario facoltativo, con la spiegazione ⓘ su come calcolarlo. Tariffe, ricarico e arrotondamento stanno in Tu › Prezzi e valgono subito per tutti i preventivi da preparare (quelli inviati tengono i loro); il costo orario serve solo al margine (una giornata conta 8 ore).
- **Prezzo effettivo di una riga** (`effectivePrice`), in quest'ordine:
  1. prezzo scritto sulla riga (a mano o di vendita copiato dal listino): fisso;
  2. riga a ore o a giornate senza prezzo d'acquisto: la tariffa di quell'unità, mai convertita dall'altra; se manca, la riga resta senza prezzo con "manca la tariffa a ora/giorno";
  3. prezzo d'acquisto × (1 + ricarico del profilo), con l'arrotondamento del profilo;
  4. altrimenti senza prezzo.
  Svuotando il prezzo scritto la riga torna al calcolo. Una riga a ore o a giornate senza quantità resta fuori dal totale ("mancano le ore/giornate"); le altre righe senza quantità valgono 1 (a corpo).
- **Unità**: un solo elenco (`units.ts`) riconosce le scritture diverse della stessa unità ("m2" = "mq", "h" = "ore", "gg" = "giornate"); lo usano sia l'abbinamento sia il prezzo.
- **Abbinamento** durante l'estrazione: 1) l'AI indica una voce con certezza (`catalog_item_id`); 2) altrimenti il codice abbina un nome o sinonimo **identico**; 3) se l'AI non è sicura, o se l'unità della riga è diversa da quella del listino, resta un suggerimento (`catalog_guess_id`) "Forse: …?" con Sì/No, senza valori copiati. Confermando un "Forse" con unità diverse compare un avviso.
- **I valori si copiano** dal listino sulla riga (prezzo di vendita, prezzo d'acquisto, unità se la riga non ne ha): se il listino cambia o la voce viene eliminata, le righe già abbinate non cambiano. Il listino si cambia solo dalla sua pagina.
- **Sinonimi che si imparano**: quando l'utente abbina a mano (o conferma un "Forse"), il titolo della riga diventa sinonimo della voce (massimo 20).
- **Prezzo detto a voce** (`spoken_price`): salvato come suggerimento ("detto: 300 €"), mai applicato da solo.
- **Nessun elenco precompilato**: il listino parte vuoto e si riempie dal sopralluogo ("Salva nel listino") o a mano.
- All'AI si passano solo id, nome, unità e sinonimi del listino (massimo 300 voci), mai i prezzi.

## Come si prova

1. Tu › Prezzi: imposta tariffa a ora (es. 40) e a giornata (es. 250); in `/app/listino` aggiungi 3-4 voci con prezzo d'acquisto (es. "Pittura lavabile", 8 €, l).
2. In un sopralluogo registra un vocale con quelle voci (anche con i tuoi nomi) più una voce assente e un lavoro a ore ("sistemare la tapparella, due ore").
3. Le voci riconosciute arrivano con il prezzo d'acquisto (prezzo = acquisto + ricarico), le incerte con "Forse: …?", la nuova senza l'etichetta "listino" e con "Nel listino" nel suo pannello; il lavoro a ore prende la tariffa a ora.
4. Abbina a mano una riga: toccala e scegli in "Prendi i prezzi dal listino"; nel listino la voce mostra il nome usato tra i "detta anche".
5. Test del database: [supabase/tests/rls_catalog.sql](../../supabase/tests/rls_catalog.sql), deve finire con `OK`.

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Modello a computo: voci neutre, prezzi dal listino", "Listino come vocabolario…", "Niente elenchi tipo: il listino parte vuoto", le voci del 2026-12-06 sui prezzi e l'ultima, "Revisione della tappa 6…", che vale dove le altre si contraddicono.

## Trappole note / attenzioni

- **Qualità dell'abbinamento non misurata a fondo**: la prova `npm run eval:ai` copre l'estrazione, non ancora l'abbinamento con un listino pieno.
- `Intl` in italiano non mette il separatore delle migliaia sotto 10.000: `formatEuro` usa `useGrouping: "always"` per scrivere "1.250,50 €".
- `applyRounding` arrotonda dopo `toPrecision(12)`, così 1,005 diventa 1,01 a qualunque grandezza (la virgola mobile darebbe 1,00).
- L'unicità del nome è su un indice di espressione (`lower(btrim(name))`): `upsert` di PostgREST non lo può usare; un doppione restituisce l'errore 23505, che l'interfaccia traduce in un messaggio.
- Test: `pricing.test.ts`, `calc.test.ts`, `format.test.ts`, `synonyms.test.ts`, `units.test.ts`, e in `merge.test.ts` abbinamento, unità diverse, suggerimenti e prezzi detti.
