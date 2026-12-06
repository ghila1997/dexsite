# Modulo: Sopralluogo (e Storage audio)

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Un sopralluogo (aperto o chiuso) legato a un cantiere, con i vocali registrati in sequenza, il loro salvataggio su Storage e la coda locale che li invia anche senza rete. Contiene il bucket privato `audio`. NON fa: foto (rimandate), trascrizione, estrazione, cancellazione di vocali, riapertura di un sopralluogo chiuso.

## Interfacce

- **Espone**: pagina `/app/sopralluoghi/[id]`; tabelle `inspections` e `voice_notes`; bucket `audio`; `InspectionControls` (registratore, coda, chiusura); `uploadVoiceNote`, `createFlusher`, `pickMimeType` in `src/modules/audio/`.
- **Consuma**: Clienti e cantieri (il sopralluogo parte da un cantiere), Tenancy, Supabase Storage.

## Come funziona

- **Registrazione**: `MediaRecorder` con il primo formato supportato (`audio/mp4` su Safari/iPhone, `webm` su Chrome), massimo 5 minuti per vocale. Allo stop il vocale diventa un `PendingNote` con un id generato sul telefono.
- **Coda**: il vocale resta in IndexedDB (`idb-store.ts`) finché l'invio non è confermato. `createFlusher` (`queue.ts`) invia in ordine di registrazione, tiene in coda i falliti, non parte due volte in contemporanea. Riparte al caricamento della pagina e quando torna la rete (`online`).
- **Invio idempotente** (`upload.ts`): carica il file in `{owner_id}/{sopralluogo}/{vocale}.{estensione}` e inserisce la riga in `voice_notes` con lo stesso id. Se file o riga esistono già (tentativo precedente arrivato a metà) li considera fatti.
- **Interfaccia**: "Registra vocale" fisso in basso, accanto al pulsante del preventivo. Durante la registrazione una schermata a tutto schermo mostra il tempo in grande, Annulla (dopo 3 secondi chiede conferma, poi il vocale non si salva) e Fine (salva e invia). Nessuna lettura del volume dal microfono: su iPhone aprire un secondo uso del microfono è un rischio per la registrazione.
- **Chiusura**: `status = closed` con `closed_at`. Il pulsante è disattivo durante la registrazione e finché ci sono vocali in coda. Da chiuso non si aggiungono vocali né si riapre (lo impone il database).
- **Riascolto**: la pagina genera link firmati a scadenza di 10 minuti (il bucket è privato).
- **Storage**: bucket `audio` privato, limite 25 MB, tipi audio consentiti; regole solo di lettura e inserimento nella propria cartella (prima parte del percorso = `auth.uid()`).

## Come si prova

Dall'iPhone, nella PWA installata:
1. Crea un cliente e premi "Inizia sopralluogo".
2. Registra tre vocali di seguito con "Registra vocale" e Fine; riascoltali nella scheda "Vocali". Prova anche Annulla: quel vocale non compare.
3. In modo aereo registra un vocale: compare "in attesa di invio"; riattiva la rete e parte da solo.
4. Chiudi il sopralluogo, esci e rientra: i vocali ci sono.

Test del database: [supabase/tests/rls_inspections.sql](../../supabase/tests/rls_inspections.sql) nel SQL Editor di Supabase, deve finire con `OK`.

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Registrazione offline-first nella PWA" e "Tappa 3: chiavi composite, permessi minimi e nessuna cancellazione".

## Trappole note / attenzioni

- **iOS**: se si blocca lo schermo o si cambia app durante la registrazione, Safari la ferma; l'invio dalla coda parte solo ad app aperta (niente sincronizzazione in background). L'app lo scrive nella pagina.
- Il database non cancella i file su Storage: oggi nessuna cancellazione, ma quando arriverà serve rimuovere anche i file.
- Un vocale in coda che il server rifiuta in modo permanente (es. sopralluogo chiuso da un altro dispositivo) riprova all'infinito: non c'è ancora un limite di tentativi né un'azione "scarta".
- Il tipo del file va salvato senza parametri (`audio/webm`, non `audio/webm;codecs=opus`) perché il bucket lo rifiuta altrimenti (`baseMime`).
- Test: `mime.test.ts` (scelta del formato), `queue.test.ts` (ordine, errori, niente doppi invii), `upload.test.ts` (percorso e "già esistente"). Il flusso completo (microfono, rete assente, iPhone) si verifica solo a mano.
