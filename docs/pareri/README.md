# Pareri

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Fa arrivare a chi gestisce l'app le segnalazioni di problemi e le idee degli artigiani, con il contesto già allegato (ultime schermate, errori recenti, telefono); registra da solo gli errori che l'app vede; chiede una volta sola "Ti trovi bene con Dexsite?" e salva ogni risposta. NON fa: chat o casella dei messaggi dentro l'app (si risponde per mail), schermata di admin (i dati si leggono dal pannello di Supabase), WhatsApp, domanda sul prezzo, aiuto con l'AI ("Chiedi", idea in [notes/aiuto-e-chiedi.md](../../notes/aiuto-e-chiedi.md)).

## Interfacce

- **Espone**: `openFeedback({ kind, from, title?, digest?, screenshot? })` (`modules/pareri/open.ts`) per aprire il modulo da qualunque schermata; `reportError(source, message, digest?)` (`trail-store.ts`) per registrare un errore; `ErrorCatcher` e `FeedbackHost`, montati una volta in `app/app/layout.tsx`; `HelpRows` in Impostazioni; `RatingCard` in Home; `app/app/error.tsx`; la rotta `POST /api/feedback`; la pagina pubblica `/supporto`.
- **Consuma**: Supabase (tabelle `feedback`, `app_errors`, bucket privato `feedback`, migrazione `supabase/migrations/20261210220000_feedback.sql`), `Sheet` e `Icon` di Aspetto, `shrinkPhoto` di Foto, `quotes` (quanti preventivi inviati), Resend per la mail (`lib/mailer.ts`), i componenti nativi dell'app degli store `ScreenshotReport` e `InAppReview` se ci sono (`native.ts`, raggiunti da `window.Capacitor.Plugins`, nessuna dipendenza nel sito).

## Come funziona

- **Impostazioni › Aiuto**: "Segnala un problema" e "Proponi un'idea" aprono un pannello sopra la schermata attuale (`FeedbackSheet`): testo (1–2000 caratteri), screenshot facoltativo dalla galleria (ridotto come le foto, lato lungo 1600, JPEG), nota "Insieme al messaggio inviamo le ultime schermate che hai aperto e il tipo di telefono". Il testo resta come bozza nel telefono (`localStorage`, una per tipo) finché non parte: si può uscire a fare lo screenshot e tornare. Dopo l'invio "Ricevuto, grazie · Ti rispondiamo per mail a …".
- **Percorso** (`trail.ts`, puro e testato; `trail-store.ts` nella sessione del browser, si azzera chiudendo l'app): le ultime 10 schermate (la stessa di fila conta una volta) e gli ultimi 5 errori.
- **Errori da soli** (`ErrorCatcher`): errori di script, promesse rifiutate (non le navigazioni interrotte) e risposte 5xx delle rotte `/api/` del nostro server vanno nel percorso e, la prima volta nella sessione (al massimo 10), in `app_errors` con la schermata e il telefono. Una schermata rotta mostra `error.tsx`: "Qualcosa non ha funzionato", **Riprova** e **Segnala il problema** (il modulo si apre con il codice dell'errore del server allegato).
- **Invio** (`api/feedback/route.ts`): controlla tipo, testo e screenshot (`feedback.ts`), carica lo screenshot in `feedback/{owner_id}/{id}.jpg`, salva la riga con i permessi dell'artigiano e la versione del deploy nel contesto, poi manda la mail: oggetto "[Dexsite] Problema: prime parole…", testo, nome dell'impresa ed email, schermate con l'ora, errori, telefono, screenshot allegato, risposta diretta all'artigiano (reply-to). Se la mail non parte o le variabili mancano, il messaggio resta salvato.
- **Voto in Home** (`RatingCard`): dal 3° preventivo inviato (stato diverso da bozza), finché non c'è una risposta con `prompt = after_3_sent`. 👍, 👎 e "Non ora" si salvano sempre in `feedback` (`kind = rating`, `rating` 1, -1 o vuoto) e la domanda non torna. 👍 nell'app degli store chiede la finestra ufficiale del voto (lo store decide se mostrarla); 👎 apre "Cosa possiamo migliorare?".
- **App degli store**: dopo uno screenshot fatto con i tasti compare per 6 secondi "Vuoi segnalare un problema? · Segnala", che apre il modulo con l'immagine della schermata già allegata, presa dall'app stessa (niente permesso sulla galleria). Android: `apps/mobile/android/.../ScreenshotReportPlugin.java`, registrato in `MainActivity`, permesso `DETECT_SCREEN_CAPTURE`, da Android 14 (prima non si può sapere e resta solo il tasto in Impostazioni). iPhone: `apps/mobile/native-ios/ScreenshotReportPlugin.swift`, da aggiungere al progetto iOS alla tappa 9b (istruzioni nel file). La finestra del voto richiede il pacchetto `@capacitor-community/in-app-review` nel guscio, alla tappa 9b; senza, 👍 dice solo grazie.
- **Variabili** (solo server): `RESEND_API_KEY`, `FEEDBACK_EMAIL_TO` (uno o più indirizzi separati da virgola; senza dominio proprio Resend scrive solo all'indirizzo del suo account), `MAIL_FROM` (in produzione `Dexsite <noreply@mail.dexsite.it>`; senza, `Dexsite <onboarding@resend.dev>`), `SUPPORT_EMAIL` per la pagina `/supporto` (letta alla build; senza resta "[EMAIL DI CONTATTO]"). In produzione `FEEDBACK_EMAIL_TO` e `SUPPORT_EMAIL` sono `info@dexsite.it`; la chiave Resend su Vercel (`Dexsite app (Vercel)`) può solo spedire dal dominio `mail.dexsite.it`.
- **Leggere i dati**: tabella `feedback` e `app_errors` nel pannello di Supabase. Quanti sono contenti: `select rating, count(*) from feedback where kind = 'rating' group by rating;`

## Come si prova

1. Impostazioni › Segnala un problema: scrivi, chiudi e riapri (il testo resta), allega uno screenshot dalla galleria, Invia → "Ricevuto, grazie".
2. Proponi un'idea senza screenshot.
3. In Supabase la tabella `feedback` ha i due messaggi con le schermate in `context`; con le variabili impostate arriva anche la mail con lo screenshot, e "Rispondi" scrive all'artigiano.
4. Con almeno 3 preventivi inviati: in Home "Ti trovi bene con Dexsite?", un tocco, la domanda non torna.

Test automatici: `modules/pareri/trail.test.ts`, `feedback.test.ts`, `rating.test.ts`, `lib/mailer.test.ts`; permessi del database in `supabase/tests/rls_feedback.sql` (ognuno vede solo i suoi pareri, nessuno li modifica o cancella, screenshot solo nella propria cartella, testo vuoto o troppo lungo rifiutato, una risposta per domanda, limite di 20 al giorno, errori solo da scrivere e al massimo 100 al giorno). Provato dall'utente sul telefono il 2026-12-10 (sito); il pop-up dopo lo screenshot e il voto dello store si provano con l'app degli store.

## Decisioni rilevanti

- [DECISIONS.md](../../DECISIONS.md), voce "Pareri: segnalazioni per mail, errori registrati da soli, voto una volta sola"

## Trappole note / attenzioni

- Il limite di 20 messaggi al giorno e quello di 100 errori al giorno sono nei trigger del database (`feedback_rate_limit`, `app_errors_cap`), non nel codice: il primo risponde con un errore ("Hai mandato molti messaggi oggi"), il secondo scarta in silenzio.
- La cartella dello screenshot la decide il server dall'utente, non il browser; il database la ricontrolla (`feedback_screenshot_own_folder`).
- `ErrorCatcher` sostituisce `window.fetch` una volta sola per vedere le risposte 5xx: chi tocca le chiamate al server lo tenga presente.
- La pagina `/supporto` è statica: cambiare `SUPPORT_EMAIL` richiede un nuovo deploy.
- `app_errors` non si rilegge dall'app (nessun permesso di lettura): gli errori si guardano solo dal pannello di Supabase.
