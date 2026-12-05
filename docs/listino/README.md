# Modulo: Listino (e prezzi sulle righe)

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Il listino personale dell'artigiano (voci con nome, unità, prezzo, costo materiale e ore facoltativi, sinonimi), che parte vuoto e cresce con l'uso,, il costo orario, i prezzi sulle righe del documento, l'abbinamento delle voci estratte al listino e il riepilogo totale/costi/margine. NON fa: preventivo per il cliente, IVA, gruppi con prezzo, PDF, materiali composti, import da Excel, tariffa oraria di vendita.

## Interfacce

- **Espone**: pagina `/app/listino` (costo orario, voci); tabella `catalog_items`; colonne `profiles.hourly_cost` e su `inspection_items` `catalog_item_id`, `catalog_guess_id`, `unit_price`, `material_cost`, `labor_hours`, `spoken_price`; logica pura in `src/modules/listino/` (`synonyms.ts`) e `src/modules/prezzi/` (`calc.ts`, `format.ts`).
- **Consuma**: Documento sopralluogo (righe, estrazione), Tenancy.

## Come funziona

- **Voce di listino**: nome (unico per utente, maiuscole e spazi a parte), unità, prezzo per unità (facoltativo: "da prezzare"), costo materiale e ore per unità (facoltativi), sinonimi ("detta anche").
- **Costo orario** nel profilo: quanto costa un'ora all'artigiano (non quanto la fa pagare). Serve solo per il margine.
- **Abbinamento** durante l'estrazione, in quest'ordine: 1) l'AI indica una voce con certezza (`catalog_item_id`); 2) altrimenti il codice abbina un nome o sinonimo **identico**; 3) se l'AI non è sicura propone un suggerimento (`catalog_guess_id`), mostrato come "Forse: …?" con Sì/No. Nessun abbinamento è mai forzato.
- **I valori si copiano** dal listino sulla riga: se il listino cambia o la voce viene eliminata, le righe già prezzate non cambiano (il collegamento si azzera). Un valore assente nel listino non cancella quello già sulla riga.
- **Sinonimi che si imparano**: quando l'utente abbina a mano (o conferma un "Forse"), il titolo della riga diventa sinonimo della voce (massimo 20).
- **Prezzo detto a voce** (`spoken_price`): salvato come suggerimento ("detto: 300 €"), mai applicato da solo.
- **Nessun elenco precompilato**: il listino parte vuoto e si riempie dal sopralluogo ("Salva nel listino") o a mano.
- **Riepilogo** sopra le Voci (solo per l'utente): totale (quantità × prezzo, quantità assente = 1), costi materiali, manodopera (ore × costo orario), margine e percentuale; voci escluse e altre zone fuori dal conto; avvisi per voci senza prezzo e costo orario mancante.
- All'AI si passano solo id, nome, unità e sinonimi del listino (massimo 300 voci), mai i prezzi.

## Come si prova

1. `/app/listino`: imposta il costo orario e aggiungi 3-4 voci con prezzo.
2. In un sopralluogo registra un vocale con quelle voci (anche con i tuoi nomi, es. "salvavita") più una voce assente.
3. Le voci riconosciute arrivano con il prezzo, le incerte con "Forse: …?", la nuova con "non in listino" e "Salva nel listino"; il riepilogo mostra totale e margine.
4. Abbina a mano una riga con "Dal listino…": nel listino la voce mostra il nome usato tra i "detta anche".
5. Test del database: [supabase/tests/rls_catalog.sql](../../supabase/tests/rls_catalog.sql), deve finire con `OK` (non ancora eseguito: rifiutato dal sistema di permessi; regole verificate in sola lettura il 2026-12-05).

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Modello a computo: voci neutre, prezzi dal listino", "Semplicità: solo il minimo per arrivare al preventivo inviato", "Listino come vocabolario: abbinamento prudente, sinonimi, elenchi tipo" e "Niente elenchi tipo: il listino parte vuoto".

## Trappole note / attenzioni

- **Qualità dell'abbinamento non misurata**: provata a mano su pochi esempi; tra due esecuzioni il risultato può variare (es. una voce che diventa attività). Le conferme a un tocco e i sinonimi riducono l'impatto.
- `Intl` in italiano non mette il separatore delle migliaia sotto 10.000: `formatEuro` usa `useGrouping: "always"` per scrivere "1.250,50 €".
- L'unicità del nome è su un indice di espressione (`lower(btrim(name))`): `upsert` di PostgREST non lo può usare; un doppione restituisce l'errore 23505, che l'interfaccia traduce in un messaggio.
- Test: `synonyms.test.ts`, `calc.test.ts`, `format.test.ts`, e in `merge.test.ts` abbinamento, suggerimenti e prezzi detti.
