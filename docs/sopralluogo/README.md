# Modulo: Sopralluogo (e Storage audio e foto)

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Un sopralluogo (aperto o chiuso) legato a un cantiere, con i vocali registrati in sequenza, il loro salvataggio su Storage e la coda locale che li invia anche senza rete. Contiene i bucket privati `audio` e `photos` e le foto del sopralluogo. NON fa: foto nel preventivo o nel PDF, trascrizione, estrazione, cancellazione di vocali, riapertura di un sopralluogo chiuso.

## Interfacce

- **Espone**: pagina `/app/sopralluoghi/[id]`; tabelle `inspections`, `voice_notes` e `inspection_photos`; bucket `audio` e `photos`; componenti foto in `src/modules/foto/`; `InspectionControls` (registratore, coda, chiusura); `uploadVoiceNote`, `createFlusher`, `pickMimeType` in `src/modules/audio/`.
- **Consuma**: Clienti e cantieri (il sopralluogo parte da un cantiere), Tenancy, Supabase Storage.

## Come funziona

- **Registrazione**: `MediaRecorder` con il primo formato supportato (`audio/mp4` su Safari/iPhone, `webm` su Chrome), massimo 5 minuti per vocale. Allo stop il vocale diventa un `PendingNote` con un id generato sul telefono.
- **Coda**: il vocale resta in IndexedDB (`idb-store.ts`) finché l'invio non è confermato. `createFlusher` (`queue.ts`) invia in ordine di registrazione, tiene in coda i falliti, non parte due volte in contemporanea. Riparte al caricamento della pagina e quando torna la rete (`online`).
- **Invio idempotente** (`upload.ts`): carica il file in `{owner_id}/{sopralluogo}/{vocale}.{estensione}` e inserisce la riga in `voice_notes` con lo stesso id. Se file o riga esistono già (tentativo precedente arrivato a metà) li considera fatti.
- **Interfaccia**: barra fissa in basso come quella della Home: "Anteprima" a sinistra (il PDF com'è adesso, `GET /api/quotes/[id]/pdf`: senza numero se non è mai partito, anche con avvisi o costi mancanti), il microfono verde al centro, "Invia" a destra (il pannello "Invia al cliente", che assegna il numero). A sopralluogo chiuso il microfono diventa un lucchetto grigio che chiede di riaprire. Durante la registrazione una schermata a tutto schermo mostra il tempo in grande, Annulla (dopo 3 secondi chiede conferma, poi il vocale non si salva) e Fine (salva e invia). Nessuna lettura del volume dal microfono: su iPhone aprire un secondo uso del microfono è un rischio per la registrazione.
- **Chiusura**: `status = closed` con `closed_at`. Il pulsante è disattivo durante la registrazione e finché ci sono vocali in coda. Da chiuso non si aggiungono vocali (lo impone il database); si riapre solo con «Riapri» (riga "Chiuso il…" in cima o menu «⋯»), che passa dalla funzione `reopen_inspection`: se il preventivo era già inviato, ricorda di rimandarlo.
- **Menu «⋯»** in alto a destra (`modules/stato/inspection-menu.tsx`): Cambia cliente (aperto e assegnato), Riapri (chiuso), Elimina sopralluogo (con vocali, audio, voci e preventivo; la conferma dice quanti). Eliminando, i vocali ancora in coda sul telefono per quel sopralluogo si scartano (`audio/forget.ts`).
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
- Eliminando una voce la foto resta, senza voce (`on delete set null`). Eliminando sopralluogo, cantiere o cliente si tolgono anche i file delle foto (`modules/stato/remove.ts`), e la conferma dice quante foto. Le foto ancora in coda per quel sopralluogo si scartano.
- **Link firmati di un'ora** generati dalla pagina; bucket `photos` privato, 10 MB, solo `image/jpeg`, regole sulla propria cartella come per l'audio.

## Registrazione rapida (microfono della barra)

- Il microfono al centro della barra in basso registra subito (`record-fab.tsx`), con un riquadro che si allarga dal pulsante: tempo, Annulla, Fine. Sotto i 2 secondi non salva nulla.
- Con "Fine" l'id del sopralluogo nasce sul telefono; il vocale va in coda con `createInspection`: la coda crea il sopralluogo senza cantiere ("Da assegnare") e poi invia il vocale, anche dopo, quando torna la rete (`upload.ts`, idempotente). Con rete si apre subito il sopralluogo.
- Una sola coda per tutta l'app (`sync.ts`); `QueueSync` nel layout `/app` la svuota all'apertura, al ritorno della rete e quando si torna sull'app. Registratore condiviso in `recorder.ts` (`useRecorder`).
- Il sopralluogo da assegnare mostra "Cliente e cantiere" (`modules/stato/assign-box.tsx`): la proposta dal vocale (un cantiere da confermare; un cliente noto con più cantieri: "Scegli il cantiere"; un cliente noto con un indirizzo nuovo: "Aggiungi questo cantiere", già scritto; un cliente sconosciuto: "Crea questo cliente"), "Scegli il cliente", "Nuovo cliente" (`/app/clienti/nuovo?assegna=<id>`, con nome e indirizzo detti già scritti).
- **Scelta del cantiere** (`modules/stato/site-picker.tsx`, anche per "Cambia cliente"): prima i clienti, con la ricerca sempre presente (nome o indirizzo di un suo cantiere), i più usati in cima e sotto il nome il cantiere (o "3 cantieri · …"). Un cliente con un solo cantiere si sceglie con un tocco; con più cantieri si sceglie quale o "Nuovo cantiere"; senza cantieri si scrive l'indirizzo. Il "+" sulla riga aggiunge un cantiere a quel cliente. In fondo "Nuovo cliente". Non si chiude finché non è assegnato. Su uno aperto e assegnato "Cambia cliente" sta nel menu «⋯»; uno chiuso non si modifica (RLS) finché non si riapre.
- `inspections.site_id` è facoltativo; `inspections.client_hint` (nome e indirizzo detti) lo scrive l'elaborazione con una chiamata AI piccola e separata (`modules/stato/client-prompt.ts`), solo su sopralluoghi da assegnare. Il confronto con i clienti lo fa il codice, non l'AI (`modules/stato/hint.ts`): se porta a un solo cantiere possibile l'elaborazione **assegna da sola** (`autoSiteId`, solo se ancora da assegnare) e la scheda, finché il sopralluogo è aperto, dice "Dal vocale: Anna · Via Olona 13" con "Cambia"; con due clienti con lo stesso nome, o un indirizzo detto che non è tra i cantieri del cliente, non assegna mai. Nome e indirizzo del cliente non finiscono nelle Note (istruzione all'AI).

## Come si prova

Dall'iPhone, nella PWA installata:
1. Crea un cliente e premi "Inizia sopralluogo".
2. Registra tre vocali di seguito con il microfono al centro della barra e Fine; riascoltali nella scheda "Vocali". Prova anche Annulla: quel vocale non compare.
3. In modo aereo registra un vocale: compare "in attesa di invio"; riattiva la rete e parte da solo.
4. Chiudi il sopralluogo, esci e rientra: i vocali ci sono.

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
