# Modulo: Listino (e prezzi sulle righe)

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Il listino personale dell'artigiano (voci di quattro tipi, con prezzi, unità e sinonimi), che parte vuoto e cresce con l'uso; le tariffe al cliente e il costo orario nel profilo; il prezzo effettivo di ogni riga del documento; l'abbinamento delle voci estratte al listino. NON fa: il preventivo per il cliente, IVA, sconto e totali (modulo [Preventivo](../preventivo/README.md)), PDF, materiali composti, import da Excel.

## Interfacce

- **Espone**: pagina `/app/listino` (manodopera e voci); tabella `catalog_items` (`name`, `kind`, `unit`, `price`, `material_cost`, `synonyms`); colonne `profiles.hourly_rate`, `daily_rate`, `hourly_cost` e su `inspection_items` `kind`, `spoken_title`, `catalog_item_id`, `catalog_guess_id`, `unit_price`, `material_cost`, `spoken_price`; logica pura in `src/modules/listino/` (`kind.ts`, `synonyms.ts`, `units.ts`) e `src/modules/prezzi/` (`pricing.ts`, `calc.ts`, `format.ts`).
- **Consuma**: Documento sopralluogo (righe, estrazione), Tenancy.

## Come funziona

- **Tipi di voce** (`kind.ts`), con un'icona del mestiere a sinistra di ogni voce nel listino e il nome del tipo scritto in testa alla riga di sintesi, nel listino e nel sopralluogo (dove a sinistra c'è il numero della riga). L'artigiano ne sceglie tre (`PICK_KINDS`):
  - **Manodopera** (cazzuola o orologio): il lavoro. Dentro restano due tipi tecnici decisi dall'unità: `work` a misura (mq, punti, a corpo: prezzo al cliente, facoltativo "Quanto ti costa" solo per il margine, anche 0) e `labor` a ore o a giornate (tariffe di Impostazioni › Tariffe e ricarichi). La parola "Lavorazione" non compare da nessuna parte.
  - **Manodopera + materiale**: la stessa manodopera con l'interruttore "Con materiale" acceso (`material_included`): il materiale è compreso nel prezzo. Facoltativo il nome del materiale ("Quale materiale", `included_material`), che compare sotto la riga come "Materiale: …". Nel listino "Quanto spendi di materiale" è per unità e facoltativo; sulla riga è in totale e serve per inviare. Spento, la manodopera non ha costo.
  - **Materiale** (barattolo): prezzo d'acquisto obbligatorio (senza non si salva: è il minimo da far pagare); prezzo al cliente facoltativo (vuoto = acquisto + ricarico; senza ricarico, al costo), mai sotto l'acquisto.
  - **Spesa** (scontrino): smaltimento, noleggio, trasferta. Un importo che passa al cliente al costo, mai con il ricarico.
  Le righe e le voci nate prima dei tipi l'hanno preso dai valori (`inferKind`, stessa regola della migrazione): a ore o a giornate senza acquisto = manodopera, solo acquisto = materiale, il resto manodopera a misura.
- **Voce di listino**: nome (unico per utente, maiuscole e spazi a parte), tipo, prezzi secondo il tipo, unità, sinonimi ("detta anche") e, per la manodopera, l'interruttore "Con materiale" (`material_included`) con il nome del materiale facoltativo (`included_material`, testo libero).
- **Materiale compreso**: sta dentro il prezzo di una manodopera e si vede, mai come riga a sé. Sulla riga sono `inspection_items.material_included` (acceso o spento) e `included_material` (il nome, facoltativo): acceso quando il materiale è detto nel vocale ("tinteggio con lavabile bianca"; con il solo "materiale compreso" resta senza nome), copiato dal listino sulle righe abbinate che non ne hanno uno detto (anche abbinando a mano o aggiungendo dal +; staccando dal listino torna spento se era quello del listino), o acceso a mano nel pannello della riga ("Con materiale"). La riga diventa "Manodopera + materiale"; il nome, se c'è, compare sotto con il barattolo ("Materiale: …"), nel listino sotto la voce, nel PDF come "Materiale compreso: …" (senza nome: "Materiale compreso"). Scegliendo Materiale o Spesa l'interruttore si spegne. Non cambia nessun prezzo.
- **Manodopera nel profilo** (in Impostazioni › Tariffe e ricarichi): tariffa a ora e tariffa a giornata, facoltative e indipendenti; costo orario facoltativo, con la spiegazione ⓘ su come calcolarlo. Tariffe, ricarico e arrotondamento stanno in Impostazioni › Tariffe e ricarichi e valgono subito per tutti i preventivi da preparare (quelli inviati tengono i loro); il costo orario serve solo al margine (una giornata conta 8 ore).
- **Prezzo effettivo di una riga** (`effectivePrice`), in quest'ordine:
  1. prezzo scritto sulla riga (a mano o di vendita copiato dal listino): fisso;
  2. manodopera a ore o a giornate (anche con il materiale dentro; le righe senza tipo: senza prezzo d'acquisto): la tariffa di quell'unità, mai convertita dall'altra; se manca, la riga resta senza prezzo con "manca la tariffa a ora/giorno";
  3. spesa con un importo: quell'importo, al costo ("al costo");
  4. manodopera a misura senza prezzo scritto: nessun prezzo ("da prezzare"), anche se ha il costo del materiale, che serve solo al margine;
  5. prezzo d'acquisto × (1 + ricarico del profilo; vuoto = 0), con l'arrotondamento del profilo, mai sotto l'acquisto (allora per eccesso);
  6. altrimenti senza prezzo.
  Svuotando il prezzo scritto la riga torna al calcolo. Una riga a ore o a giornate senza quantità resta fuori dal totale ("mancano le ore/giornate"); le altre righe senza quantità valgono 1 (a corpo).
- **Unità**: una lista chiusa (`units.ts`): mq, ml, mc, pz, kg, l, ore, giornate; senza unità = a corpo. Si sceglie da un menu di sole sigle ufficiali (`unit-select.tsx`), mai scritta a mano. Il vocabolario è unico, ma il menu offre per ogni tipo solo le sue unità (`unitsFor`): manodopera a corpo, m², m, m³, pz (a tempo: i tasti "A ore" e "A giornate"; nel listino ore e giornate stanno nel menu); materiale a corpo, m², m, m³, pz, kg, L; spesa tutte, anche ore e giornate (noleggi a giornate, smaltimenti a m³ o kg, ponteggio a m², viaggi a pz). Un'unità che il tipo non offre (tipo cambiato, o scritta dall'AI) resta nel menu, non sparisce. Nel database restano le chiavi (mq, ml, mc, pz, kg, l, ore, giornate), le sigle si mostrano con `unitSymbol` e `quantityLabel` ("40 m²", "1 giornata"), anche nel PDF; il database rifiuta altro (migrazione `20261210160000_units_from_list.sql`). `normalizeUnit` porta alla lista le parole dette ("m2" = "mq", "sacchi", "rotoli", "punti luce" = "pz", "h" = "ore", "gg" = "giornate"); una parola sconosciuta = nessuna unità. Il prezzo dice sempre l'unità: "9,00 €/m²", "40,00 €/ora", "250,00 €/giornata" (`perUnit`, `priceLabel`). Materiale e spesa a ore o a giornate non diventano manodopera a tariffa: hanno il loro prezzo per unità.
- **Abbinamento** durante l'estrazione: 1) l'AI indica una voce con certezza (`catalog_item_id`); 2) altrimenti il codice abbina un nome o sinonimo **identico**; 3) se l'AI non è sicura, o se l'unità della riga è diversa da quella del listino, resta un suggerimento (`catalog_guess_id`) "Forse: …?" con Sì/No, senza valori copiati. Confermando un "Forse" con unità diverse compare un avviso.
- **Pagina Listino**: in cima la Manodopera con le tariffe (tocco: Impostazioni › Tariffe e ricarichi); il + verde in basso a destra apre "Nuova voce"; poi i filtri per tipo (Tutto, Manodopera, Materiali, Spese; compaiono solo i tipi presenti) e la ricerca sopra 8 voci. Ogni voce mostra icona, nome, "tipo · prezzo" come lo legge l'artigiano, "Materiale: …" se c'è e i "detta anche". Un tocco apre il pannello con la scelta del tipo (tre riquadri: Manodopera, Materiale, Spesa), l'interruttore "Con materiale" per la manodopera e solo i campi di quel tipo; da lì si elimina. Con `?voce=<id>` (dal "Modifica" nella riga di un sopralluogo) si apre subito quella voce; chiudendola il parametro si toglie.
- **Il titolo resta quello detto**: abbinando una riga al listino (dall'AI o a mano) arrivano prezzi, unità, tipo e materiale, non il nome; sotto il nome della riga il pannello dice «Dal listino · nome della voce». Le righe di prima, dove l'AI metteva il nome del listino come titolo, conservano le parole dette in `spoken_title`. "Scollega" stacca la riga dal listino e toglie i valori copiati (quelli scritti dopo a mano restano), senza imparare sinonimi; il titolo resta com'è (le parole dette salvate sono la trascrizione grezza, non un titolo).
- **Il tipo di una riga**: dal listino se abbinata (anche confermando un "Forse"), manodopera se a ore o a giornate, altrimenti quello proposto dall'AI (nel dubbio manodopera a misura); si cambia nella linguetta Prezzo del pannello della riga (Manodopera, Materiale, Spesa, poi A misura / Ore / Giornate; vale con Salva; scegliendo Manodopera su una riga a ore o a giornate resta a tempo). "Nel listino" salva anche il tipo.
- **I valori si copiano** dal listino sulla riga (tipo, prezzo di vendita, prezzo d'acquisto, materiale compreso se la riga non ne ha uno, unità se la riga non ne ha): se il listino cambia o la voce viene eliminata, le righe già abbinate non cambiano. Il listino si cambia solo dalla sua pagina.
- **Aggiorna anche nel listino** (`catalog-sync.ts`, `catalogPatchFromRow`): nel pannello di una riga collegata, un interruttore sopra "Salva" (spento di partenza) scrive sulla voce di listino tipo, unità, prezzo di vendita, prezzo d'acquisto o costo e materiale compreso della riga. Il nome e i sinonimi della voce non cambiano; le altre righe già collegate e i preventivi esistenti tengono i loro valori copiati. Un materiale senza prezzo d'acquisto non aggiorna il listino.
- **Sinonimi che si imparano**: quando l'utente abbina a mano (o conferma un "Forse"), il titolo della riga diventa sinonimo della voce (massimo 20).
- **Prezzo detto a voce** (`spoken_price`): salvato come suggerimento ("detto: 300 €"), mai applicato da solo.
- **Nessun elenco precompilato**: il listino parte vuoto e si riempie dal sopralluogo ("Ricorda nel listino", o "Nuova voce" dal menu del listino su una riga già collegata) o a mano.
- All'AI si passano solo id, nome, unità e sinonimi del listino (massimo 300 voci), mai i prezzi.

## Come si prova

1. Impostazioni › Tariffe e ricarichi: imposta tariffa a ora (es. 40) e a giornata (es. 250); in `/app/listino` aggiungi con il + verde una manodopera (es. "Tinteggio pareti", 9 €, mq, con "Con materiale" acceso), un materiale ("Pittura lavabile", acquisto 8 €, l) e una spesa ("Smaltimento", 80 €, viaggio).
2. In un sopralluogo registra un vocale con quelle voci (anche con i tuoi nomi) più una voce assente e un lavoro a ore ("sistemare la tapparella, due ore").
3. Le voci riconosciute arrivano con il prezzo d'acquisto (prezzo = acquisto + ricarico), le incerte con "Forse: …?", la nuova senza l'etichetta "listino" e con "Nel listino" nel suo pannello; il lavoro a ore prende la tariffa a ora.
4. Abbina a mano una riga: toccala e scegli in "Prendi i prezzi dal listino"; nel listino la voce mostra il nome usato tra i "detta anche".
5. Registra un vocale che nomina una voce del listino con altre parole: la riga ha il nome del listino e «Hai detto …»; "Non è questa" la riporta alle tue parole senza prezzo.
6. Test del database: [supabase/tests/rls_catalog.sql](../../supabase/tests/rls_catalog.sql), deve finire con `OK`.

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Modello a computo: voci neutre, prezzi dal listino", "Listino come vocabolario…", "Niente elenchi tipo: il listino parte vuoto", le voci del 2026-12-06 sui prezzi e l'ultima, "Revisione della tappa 6…", che vale dove le altre si contraddicono.

## Trappole note / attenzioni

- **Qualità dell'abbinamento non misurata a fondo**: la prova `npm run eval:ai` copre l'estrazione, non ancora l'abbinamento con un listino pieno.
- `Intl` in italiano non mette il separatore delle migliaia sotto 10.000: `formatEuro` usa `useGrouping: "always"` per scrivere "1.250,50 €".
- `applyRounding` arrotonda dopo `toPrecision(12)`, così 1,005 diventa 1,01 a qualunque grandezza (la virgola mobile darebbe 1,00).
- L'unicità del nome è su un indice di espressione (`lower(btrim(name))`): `upsert` di PostgREST non lo può usare; un doppione restituisce l'errore 23505, che l'interfaccia traduce in un messaggio.
- **Tipo e parole dette con l'AI vera**: `listino.eval.ts` (in `npm run eval:ai`) prova che "tinteggio con lavabile" resti una riga sola con il materiale compreso e che la pittura detta "a parte" con la quantità diventi una riga sua; prova inoltre con un listino piccolo che "prese tedesche" si abbini a "Presa Schuko" tenendo le parole dette, che smaltimento e noleggio vengano spese, pittura materiale, tinteggio e ore manodopera. Non misura un listino pieno.
- Test: `pricing.test.ts`, `calc.test.ts` (anche costi per tipo, spese al costo, voci senza costo), `format.test.ts`, `synonyms.test.ts`, `units.test.ts`, e in `merge.test.ts` abbinamento, unità diverse, suggerimenti e prezzi detti.
