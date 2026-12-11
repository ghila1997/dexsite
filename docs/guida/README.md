# Guida al primo accesso

Al primo accesso l'artigiano fa davvero il suo primo preventivo, un tocco per passo: la guida accende il tasto vero da toccare e mette un fumetto vicino; toccandolo, il tasto fa il suo lavoro e la guida passa al passo dopo. Poi in Home il riquadro **Per iniziare** con quello che manca per mandare preventivi veri. NON fa: giro delle schermate a fumetti, video, esempi già pronti, domande sul mestiere.

## Interfacce

- **Espone**: `GuideLoader` (montato in `app/app/layout.tsx`), `StartCard` in Home, `RestartGuideRow` in Impostazioni; colonne `profiles.guide_step` e `profiles.start_hidden` (migrazione `supabase/migrations/20261209220000_first_run_guide.sql`, aggiornabili dall'utente sulla sua riga).
- **Consuma**: gli attributi `data-guide` sui tasti veri: `record` (microfono della barra, `record-fab.tsx`), `stop` (Fine della registrazione), `mic-error` (messaggio d'errore del registratore), `item` (righe dei Lavori, `document-view.tsx`), `save` (Salva del pannello della voce), `again` (microfono della scheda), `preview` (Anteprima, `inspection-controls.tsx`), `send` (Invia della barra, `send-quote.tsx`); `deleteInspection` e `forgetPending` per "eliminalo".

## Come funziona

- **Passi** (`steps.ts`, puri e testati): `welcome` → `record` → `stop` → `item` → `save` → `more` → `preview` → `send` → `done` → `finished` (valori ammessi in `profiles.guide_step`: migrazione `20261210140000_guide_more_send.sql`). I nuovi account partono da `welcome`; gli account che c'erano prima della guida sono già a `finished` con il riquadro chiuso. Un valore sconosciuto vale `finished` (mai bloccare l'app).
- **Benvenuto** (solo in Home): "Benvenuto in" e sotto la scritta dexsite grande (con il logo come d), "Il tuo primo preventivo, parlando", tre punti, **Iniziamo** o "Lo guardo dopo" (= guida finita).
- **Passi con il tasto** (`guide.tsx`): ogni 250 ms la guida guarda se il tasto del passo è sullo schermo (solo i tasti visibili: con `cacheComponents` la pagina lasciata resta nel DOM, nascosta); se c'è lo accende (anello color accento, il resto scurito) e mette il fumetto sopra o sotto, con "Passo N di 9" e "Salta la guida". Non blocca i tocchi: l'ascolto è in fase di cattura e il tasto lavora come sempre. Dentro un pannello (`<dialog>` modale) il fumetto va nel pannello, altrimenti resterebbe sotto; se il tasto è fuori schermo (Salva in fondo al pannello) il fumetto resta in basso senza freccia.
  1. **Registra**: "Tocca qui e racconta un lavoro". Se il microfono è negato, al posto del passo 2 compare "Serve il microfono" con come attivarlo su iPhone e Android.
  2. **Fine**: mentre registra il fumetto sta in alto ("Sto registrando: parla adesso", con la frase d'esempio), così il cronometro resta visibile. Con Fine il sopralluogo si apre da solo (come sempre).
  3. **Le voci**: mentre l'app legge il vocale si accende il riquadro "Da completare" ("qui compaiono il cliente e l'indirizzo che hai detto") e nient'altro, finché la lettura non è finita: cliente, luogo e voci arrivano in momenti diversi e il fumetto non deve saltare avanti e indietro; appena arrivano le voci si accende la prima riga dei Lavori ("Tocca una voce: si apre il suo pannello"). Se il vocale nuovo è elaborato e non ha voci, si accende il microfono della scheda con "Non ho trovato lavori da preventivare" e un esempio; il messaggio torna solo se anche il vocale dopo il "riprova" non ha voci (`data-count` sul segnale `notes-idle`).
  - **Cliente e luogo dei lavori**, prima delle voci e finché il riquadro "Da completare" li chiede (passi 3 e 4 nel fumetto, senza cambiare il passo salvato): si accende Scegli (o Crea, o Conferma se il cliente è stato sentito nel vocale); nel pannello dei clienti "Nuovo cliente"; nella pagina del nuovo cliente "Salva cliente" (senza scurire i campi). Poi la riga del luogo: "Sono qui" o "Scrivi" (o Conferma se l'indirizzo è stato detto); nel pannello dell'indirizzo Salva, con il fumetto in alto. Se non c'è niente da completare perché l'app ha collegato da sola un cliente già salvato (e l'indirizzo detto), si accendono nome e indirizzo in cima alla scheda: "Cliente e indirizzo li ho presi dal vocale" (si cambiano da ⋯), con **Avanti** (passo 4 nel fumetto, segnale `heard`); non compare se cliente e luogo li ha completati l'artigiano.
  4. **Prezzo e Salva** nel pannello della voce. Si accende prima il prezzo ("Scrivi il prezzo per unità": al mq, al pezzo, non il totale; la casella dice "€ / mq"), con **Avanti** nel fumetto: chiude la tastiera e passa a Salva, che sta sempre in fondo al pannello, con il fumetto sopra. «Ricorda nel listino» (voci non collegate al listino) sta sotto il nome, in alto, e resta in vista. Se il pannello si chiude senza Salva si riaccendono le voci, senza andare avanti.
  5. **Altri vocali**: chiuso il pannello con Salva si accende il microfono della scheda ("Altro da aggiungere? Registra un altro vocale: le voci nuove si aggiungono") con **Avanti** nel fumetto. Registrare è facoltativo: Avanti o il tocco sul microfono vanno al passo dopo; mentre registra si accende Fine.
  6. **Anteprima**: apre il PDF; tornando alla scheda si accende Invia.
  7. **Invia**, solo spiegato: si accende Invia sulla barra con "Da Invia lo mandi al cliente" (oggetto, come vede i prezzi, poi Condividi apre WhatsApp, email o un'altra app con il PDF allegato) e **Fatto** nel fumetto, che porta alla fine. Durante la prova non parte niente. Se si tocca Invia lo stesso, la guida va avanti e la fine compare quando il pannello di invio si chiude.
- **Fine**: "Fatto: il tuo primo preventivo", **Tienilo** (va in Home) o "Era una prova, eliminalo" (al secondo tocco elimina il sopralluogo con vocali, voci e preventivo).
- Il passo si salva nel profilo a ogni tocco: la guida riprende dove era, anche su un altro telefono.
- **Per iniziare** (`start.ts`, `start-card.tsx`), in Home sotto il banner della prova, a guida finita: Primo sopralluogo registrato, Dati dell'impresa e logo (fatto con nome e partita IVA), Tariffe e ricarichi (tariffa a ora o a giornata), Primo preventivo inviato; si spuntano da soli, quelli da fare portano alla pagina giusta. Sparisce quando è tutto fatto o con la X (`start_hidden`). Non si vede cercando.
- **Rivedi la guida** in Impostazioni (gruppo App): riporta a `welcome` e apre la Home.

## Come si prova

Test automatici: `modules/guida/steps.test.ts` (ordine, ripieghi, microfono negato), `modules/guida/start.test.ts`.

Prova a mano (fatta il 2026-12-09 in locale, tranne la registrazione vera: il browser di prova non ha il microfono):

1. Registra un account nuovo: in Home il benvenuto; Iniziamo.
2. Tocca il microfono acceso, leggi la frase d'esempio, tocca Fine: si apre il sopralluogo con "L'app sta scrivendo le voci", poi si accende la prima voce.
3. Tocca la voce, scrivi un prezzo, scorri e tocca Salva; tocca Avanti sul microfono; tocca Anteprima e torna alla scheda; leggi il fumetto su Invia e tocca Fatto: "Fatto"; prova "Era una prova, eliminalo" (due tocchi).
4. In Home "Per iniziare · 1 di 4"; inserisci nome e P.IVA dell'impresa: la casella si spunta.
5. Impostazioni › Rivedi la guida: torna il benvenuto; "Lo guardo dopo" lo chiude.

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Guida al primo accesso: il primo preventivo fatto davvero".
