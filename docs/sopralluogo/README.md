# Modulo: Sopralluogo (e Storage audio e foto)

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Un sopralluogo (aperto, o chiuso = preventivo bloccato dopo l'invio) legato a un cliente e con il suo indirizzo dei lavori, con i vocali registrati in sequenza, il loro salvataggio su Storage e la coda locale che li invia anche senza rete. Contiene i bucket privati `audio` e `photos` e le foto del sopralluogo. NON fa: foto nel preventivo o nel PDF, trascrizione, estrazione, cancellazione di vocali, riapertura di un sopralluogo chiuso.

## Interfacce

- **Espone**: pagina `/app/sopralluoghi/[id]`; tabelle `inspections`, `voice_notes` e `inspection_photos`; bucket `audio` e `photos`; componenti foto in `src/modules/foto/`; `InspectionControls` (registratore, coda, chiusura); `uploadVoiceNote`, `createFlusher`, `pickMimeType` in `src/modules/audio/`.
- **Consuma**: Clienti (il sopralluogo parte dalla scheda di un cliente o dal microfono), Tenancy, Supabase Storage.

## Come funziona

- **Registrazione**: `MediaRecorder` con il primo formato supportato (`audio/mp4` su Safari/iPhone, `webm` su Chrome), massimo 5 minuti per vocale. Allo stop il vocale diventa un `PendingNote` con un id generato sul telefono.
- **Coda**: il vocale resta in IndexedDB (`idb-store.ts`) finché l'invio non è confermato. `createFlusher` (`queue.ts`) invia in ordine di registrazione, tiene in coda i falliti, non parte due volte in contemporanea. Riparte al caricamento della pagina e quando torna la rete (`online`).
- **Invio idempotente** (`upload.ts`): carica il file in `{owner_id}/{sopralluogo}/{vocale}.{estensione}` e inserisce la riga in `voice_notes` con lo stesso id. Se file o riga esistono già (tentativo precedente arrivato a metà) li considera fatti.
- **Interfaccia**: barra fissa in basso come quella della Home: "Anteprima" a sinistra (il PDF com'è adesso, `GET /api/quotes/[id]/pdf`: senza numero se non è mai partito, anche con avvisi o costi mancanti), il microfono verde al centro, "Invia" a destra (il pannello "Invia al cliente", che assegna il numero). A preventivo bloccato il microfono diventa un lucchetto grigio che chiede "Modificare il preventivo?". "Invia" aspetta finché ci sono vocali in coda sul telefono o in elaborazione. Durante la registrazione una schermata a tutto schermo mostra il tempo in grande, Annulla (dopo 3 secondi chiede conferma, poi il vocale non si salva) e Fine (salva e invia). Nessuna lettura del volume dal microfono: su iPhone aprire un secondo uso del microfono è un rischio per la registrazione.
- **Blocco dopo l'invio** (`status = closed` con `closed_at`): non c'è più un "Chiudi sopralluogo" a mano. Il sopralluogo si chiude da solo quando il preventivo parte (`POST /api/quotes/[id]/sent`; resta aperto se ci sono vocali ancora in elaborazione). Da chiuso il database rifiuta (`inspection_locked`, trigger `items_locked_guard` e `quotes_locked_guard`): nuovi vocali, righe "Lavori" (nuove, modificate, tolte) e opzioni/prezzi del preventivo (vista, IVA, sconto, compreso, non compreso, condizioni, ricarico e tariffe). Restano liberi attività, note interne, titolo, stato del preventivo e un nuovo invio dello stesso PDF. Nella scheda: "· bloccato" in cima, in "Lavori" il riquadro "Bloccato dopo l'invio · Modifica", le righe si leggono ma non si aprono, niente + né eliminazione dei vocali, niente "Sconto e prezzo finale" né opzioni nel pannello d'invio. "Modifica" (riquadro, lucchetto o menu «⋯») chiede conferma e passa dalla funzione `reopen_inspection`; al prossimo invio si blocca di nuovo.
- **Menu «⋯»** in alto a destra (`modules/stato/inspection-menu.tsx`): Cambia cliente (aperto e assegnato), Modifica il preventivo (bloccato), Elimina sopralluogo (con vocali, audio, voci e preventivo; la conferma dice quanti). Eliminando, i vocali ancora in coda sul telefono per quel sopralluogo si scartano (`audio/forget.ts`).
- **Eliminare un vocale**: cestino accanto al vocale, solo a elaborazione finita o in errore. Toglie audio, trascrizione e le voci nate da lui non corrette a mano; quelle corrette restano.
- **Eliminare una voce, attività o nota**: «Elimina» nel pannello della riga, con conferma.
- **Riascolto**: la pagina genera link firmati a scadenza di 10 minuti (il bucket è privato).
- **Storage**: bucket `audio` privato, limite 25 MB, tipi audio consentiti; regole di lettura, inserimento e cancellazione solo nella propria cartella (prima parte del percorso = `auth.uid()`).

## Foto

- **Su una voce**: nel pannello della voce, sezione "Foto" con "Aggiungi" (sul telefono sceglie fotocamera o galleria, anche più foto insieme). Le miniature (fino a 4, poi "+N") stanno sotto la riga; un tocco apre la foto grande.
- **Del sopralluogo**: scheda "Foto" accanto a Voci, Attività, Note e Vocali, con il + verde in basso a destra per aggiungere foto (senza voce), come in Lavori, Attività e Note, e tutte le foto divise per "Del sopralluogo" e per voce.
- **Foto grande** (`PhotoViewer` in `modules/foto/photos.tsx`): "Di quale voce" la sposta su un'altra voce o tra quelle del sopralluogo; "Elimina" con conferma toglie prima il file e poi la riga.
- **Solo per l'artigiano**: non vanno nel preventivo né nel PDF.
- **Rimpicciolite sul telefono** (`shrink.ts`): lato lungo al massimo 1600 px, JPEG 0,8 (circa 300 KB), orientamento della fotocamera rispettato. Una foto che il browser non sa leggere (es. HEIC su Chrome) dà "Non riesco a leggere una foto".
- **Coda come i vocali**: la foto va in IndexedDB (store `pending-photos`, database `cantiere` versione 2) e si vede subito, un po' spenta, finché non parte. `QueueSync` invia foto e vocali con lo stesso `createFlusher` generico. Invio idempotente (`upload.ts`): file in `{owner_id}/{sopralluogo}/{foto}.jpg`, riga con lo stesso id; se la voce nel frattempo è stata eliminata la foto arriva senza voce.
- **Massimo 10 foto per voce** (controllo nell'app). Le foto si aggiungono solo a sopralluogo aperto (lo impone il database); spostare ed eliminare si può sempre.
- Eliminando una voce la foto resta, senza voce (`on delete set null`). Eliminando sopralluogo o cliente si tolgono anche i file delle foto (`modules/stato/remove.ts`), e la conferma dice quante foto. Le foto ancora in coda per quel sopralluogo si scartano.
- **Link firmati di un'ora** generati dalla pagina; bucket `photos` privato, 10 MB, solo `image/jpeg`, regole sulla propria cartella come per l'audio.

## Registrazione rapida (microfono della barra)

- Il microfono al centro della barra in basso registra subito (`record-fab.tsx`), con un riquadro che si allarga dal pulsante: tempo, Annulla, Fine. Sotto i 2 secondi non salva nulla.
- Con "Fine" l'id del sopralluogo nasce sul telefono; il vocale va in coda con `createInspection`: la coda crea il sopralluogo senza cliente ("Da assegnare") e poi invia il vocale, anche dopo, quando torna la rete (`upload.ts`, idempotente). Con rete si apre subito il sopralluogo.
- Una sola coda per tutta l'app (`sync.ts`); `QueueSync` nel layout `/app` la svuota all'apertura, al ritorno della rete e quando si torna sull'app. Registratore condiviso in `recorder.ts` (`useRecorder`).
- **«Da completare»** (`modules/stato/todo-box.tsx`, logica in `todo.ts` → `todoState`): un solo riquadro in cima al sopralluogo, sopra il totale, finché mancano il cliente o l'indirizzo dei lavori (l'indirizzo solo su un sopralluogo aperto). Prima la riga **Cliente**: il cliente in rubrica riconosciuto dal vocale con "Conferma", un nome nuovo con l'etichetta "nuovo" e "Crea" (`/app/clienti/nuovo?assegna=<id>`, con nome e indirizzo detti già scritti), altrimenti "Nessuno" con "Scegli ›"; toccando il nome si sceglie un altro cliente. Poi la riga **Luogo dei lavori**: l'indirizzo detto (o quello proposto per il cliente riconosciuto) con "Conferma" (toccandolo si corregge), altrimenti "Non detto" con "Sono qui" e "Scrivi". Mentre un vocale è in lettura e il suggerimento non c'è ancora, solo "Sto leggendo il vocale…" con le righe grigie e nessun pulsante: poi tutto insieme. Se un vocale è finito in errore e non si è letto niente: "Non sono riuscito a leggere il vocale: scegli tu." Completata una riga sparisce; completate entrambe sparisce il riquadro e nome e indirizzo restano in cima, sotto il titolo.
- **Indirizzo dei lavori sul sopralluogo** (`inspections.address`, fino a 200 caratteri; niente cantieri): ogni sopralluogo ha il suo, anche con lo stesso cliente. Si vede sotto il titolo in cima alla scheda (anche da assegnare). Proposto sempre da solo: quello detto nel vocale, altrimenti l'ultimo usato con quel cliente, altrimenti l'indirizzo del cliente (`defaultAddress` in `modules/stato/pick.ts`); sotto il campo gli indirizzi già usati con quel cliente e il suo, da toccare (`addressChoices`, senza doppioni). Si può lasciare vuoto.
- **Suggerimenti di Google Maps mentre si scrive** (`modules/stato/address-input.tsx`, nel campo dell'indirizzo dei lavori e in quello del cliente): dalle 3 lettere, dopo 300 ms di pausa, fino a 5 suggerimenti solo in Italia (`POST /api/places` con `{input, session}`, provider in `lib/places.ts`: Places API "New", Autocomplete + Place Details legati dalla stessa sessione, così Google li conta come una ricerca sola). Sceglierne uno scrive l'indirizzo pulito ("Via Roma 1, Seriate") e, per il sopralluogo, salva il punto esatto (`location_accuracy` = 0). Si può sempre scrivere a mano: sotto il campo "Non verificato su Maps: scegli un suggerimento". Cambiare il testo dopo una scelta toglie il punto di Maps (quello del GPS invece resta). Senza chiave o senza rete il campo resta normale.
- **"Usa la mia posizione" (`modules/stato/address-form.tsx`, nel campo dell'indirizzo in tutti e tre i punti): il telefono ascolta il GPS fino a 15 secondi e tiene la lettura migliore, fermandosi appena scende sotto i 15 m (`locate` in `location.ts`; si vede "Cerco la posizione… ±35 m"). Poi il server chiede l'indirizzo a Google (`POST /api/geocode`, chiave `GOOGLE_MAPS_API_KEY` solo sul server, provider in `lib/geocode.ts`) e lo scrive nel campo come "Via Roma 1, Seriate". Avvisi: sopra i 50 m "Posizione poco precisa: controlla via e numero, meglio da fuori"; civico non verificato da Google (non ROOFTOP) "Numero civico stimato: controllalo". Il punto (`inspections.lat`, `lng`, `location_accuracy` in metri) si salva anche se Google non trova l'indirizzo o la chiave manca. Correggere il testo a mano tiene il punto; scegliere un altro indirizzo dalle scelte lo toglie; "Togli il punto" lo toglie a mano. La posizione parte solo al tocco.
- **"Sono qui"** (nel riquadro «Da completare»): prende la posizione come "Usa la mia posizione" (si vede "Cerco… ±35 m") e apre il campo già compilato, con la precisione o l'avviso, da controllare e salvare; "Scrivi" apre il campo vuoto. L'indirizzo salvato così resta quando poi si assegna il cliente (proposto per primo, con il suo punto; "Conferma" del cliente riconosciuto tiene questo invece di quello detto) e "Crea" non lo cambia. «⋯» › "Cambia indirizzo" c'è anche prima di assegnare il cliente, se un indirizzo c'è già.
- **Indirizzo che apre Google Maps**: in cima al sopralluogo (e nella scheda cliente l'indirizzo del cliente) l'indirizzo è un link: con il punto salvato porta lì esatto, altrimenti cerca l'indirizzo scritto (`mapsUrl`). Nelle righe degli elenchi no: la riga intera apre già il sopralluogo.
- **Scelta del cliente** (`modules/stato/client-picker.tsx`, anche per «⋯» › Cambia cliente): un elenco con la ricerca (nome o uno dei suoi indirizzi), i più usati in cima, sotto il nome l'indirizzo che verrebbe proposto. Toccato il cliente si conferma l'indirizzo (`AddressForm`). In fondo "Nuovo cliente". Su un sopralluogo aperto e assegnato il menu «⋯» ha "Cambia indirizzo" (lo stesso campo con le scelte) e "Cambia cliente"; uno chiuso non si modifica (RLS) finché non si riapre.
- `inspections.client_id` è facoltativo (null = "Da assegnare"); `inspections.client_hint` (nome e indirizzo detti) lo scrive l'elaborazione con una chiamata AI piccola e separata (`modules/stato/client-prompt.ts`), su sopralluoghi da assegnare o assegnati ma senza indirizzo. Il confronto con i clienti lo fa il codice, non l'AI (`modules/stato/hint.ts`, `matchHint`): per indirizzo (del cliente o di un suo sopralluogo) o per nome; se porta a un solo cliente possibile l'elaborazione **assegna da sola** (`autoAssign`, solo se ancora da assegnare) con l'indirizzo proposto, senza avvisi nella scheda (se ha sbagliato, «⋯» › Cambia cliente); con due clienti con lo stesso nome, o lo stesso indirizzo per due clienti, non propone nulla. Un sopralluogo assegnato senza indirizzo prende quello detto nel vocale. Nome e indirizzo del cliente non finiscono nelle Note (istruzione all'AI).

## Come si prova

Dall'iPhone, nella PWA installata:
1. Crea un cliente e premi "Inizia sopralluogo".
2. Registra tre vocali di seguito con il microfono al centro della barra e Fine; riascoltali nella scheda "Vocali". Prova anche Annulla: quel vocale non compare.
3. In modo aereo registra un vocale: compare "in attesa di invio"; riattiva la rete e parte da solo.
4. Esci e rientra: i vocali ci sono. Invia il preventivo: in cima compare "bloccato", le righe "Lavori" non si aprono, le attività si spuntano ancora; il lucchetto → "Modifica" lo sblocca.

5. Apri una voce, "Aggiungi" nella sezione Foto, scatta: la miniatura compare sotto la riga. Toccala: la vedi grande, spostala tra quelle del sopralluogo (scheda "Foto"), poi eliminala.

Test del database: [supabase/tests/rls_inspections.sql](../../supabase/tests/rls_inspections.sql) e [supabase/tests/rls_photos.sql](../../supabase/tests/rls_photos.sql) nel SQL Editor di Supabase, devono finire con `OK`.

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Registrazione offline-first nella PWA" e "Tappa 3: chiavi composite, permessi minimi e nessuna cancellazione".

## Trappole note / attenzioni

- **iOS**: se si blocca lo schermo o si cambia app durante la registrazione, Safari la ferma; l'invio dalla coda parte solo ad app aperta (niente sincronizzazione in background). L'app lo scrive nella pagina.
- Il database non cancella i file su Storage: lo fa `modules/stato/remove.ts` prima di eliminare le righe. Un file tolto e una riga rimasta (rete caduta a metà) lascia un vocale "File non disponibile": si elimina di nuovo.
- Un vocale in coda che il server rifiuta in modo permanente (es. sopralluogo chiuso da un altro dispositivo) riprova all'infinito: non c'è ancora un limite di tentativi né un'azione "scarta".
- Il tipo del file va salvato senza parametri (`audio/webm`, non `audio/webm;codecs=opus`) perché il bucket lo rifiuta altrimenti (`baseMime`).
- Le foto non si eliminano in SQL (Supabase vieta di cancellare da `storage.objects`): solo dalla Storage API, file prima della riga.
- Test: `foto/upload.test.ts` (percorso, già esistente, voce sparita), `foto/shrink.test.ts` (misure), `mime.test.ts` (scelta del formato), `queue.test.ts` (ordine, errori, niente doppi invii), `upload.test.ts` (percorso e "già esistente"). Il flusso completo (microfono, rete assente, iPhone) si verifica solo a mano.
