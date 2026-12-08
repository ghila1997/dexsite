# Modulo: Export e invio

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Fare il PDF del preventivo e farlo partire dal menu "Condividi" del telefono (WhatsApp, Mail, qualunque app), con il numero progressivo, la copia di ciò che è partito e lo stato "Inviato" automatico. NON fa: invio di mail dal server, tracciamento dell'apertura, versioni multiple del preventivo (un nuovo invio sostituisce la copia), firma digitale.

## Interfacce

- **Espone**: rotte `GET /api/quotes/[id]/pdf` (guardare il PDF senza inviarlo; `?quale=inviato` quello partito all'ultimo invio), `POST /api/quotes/[id]/pdf` (prepara il PDF da inviare: assegna il numero, non segna "Inviato"), `POST /api/quotes/[id]/sent` (la condivisione è andata: salva la copia e lo stato); colonne `quotes.number`, `number_year`, `sent_snapshot`, `profiles.pdf_signature`; funzione `reserve_quote_number`; in `src/modules/invio/`: `data.ts` (`QuotePdfData`, `buildPdfData`, `changedSince`, `parseSnapshot`, `pdfFileName`, `pdfText`), `pdf.tsx` (`renderQuotePdf`), `send.ts` (`sendPatch`), `server.ts` (`loadQuoteForPdf`, `reserveNumber`, `loadLogo`), componenti `SendQuote`, `SentInfo`.
- **Consuma**: Preventivo (`buildClientQuote`, `rowToSettings`, `QuoteOptions`), Stato (`statusPatch`), Profilo (dati dell'impresa e logo), Clienti (nome e indirizzo).

## Come funziona

- **Anteprima senza numero**: "Anteprima" nella barra del sopralluogo e il foglio sulle righe della Home aprono `GET …/pdf`, che non assegna il numero né blocca per i costi mancanti; dalla Home un preventivo inviato, accettato o rifiutato apre la versione inviata (`?quale=inviato`). Il numero lo prendono solo i preventivi per cui si apre "Invia".
- **Pannello "Invia al cliente"** ("Invia" a destra nella barra del sopralluogo): se ci sono righe che bloccano l'invio (costo d'acquisto mancante o prezzo sotto il costo, vedi [Preventivo](../preventivo/README.md)) mostra solo "Prima di inviare" con l'elenco e il link alle righe, senza preparare il PDF né assegnare il numero; anche `POST …/pdf` e `POST …/sent` rispondono 409 `blocked`. Altrimenti, appena si apre prepara il PDF (`POST …/pdf`), perché su iPhone la condivisione di un file funziona solo subito dopo un tocco e il file deve essere già pronto. Mostra gli avvisi ("Puoi inviarlo lo stesso"), il nome dell'impresa se manca, le opzioni "Prima di inviare, se serve" (vedi [Preventivo](../preventivo/README.md)), poi Vedi PDF e Condividi. Dove il browser non condivide file: Scarica PDF e "L'ho inviato: segna come inviato".
- **Numero**: "Preventivo n. 2026-001", progressivo per artigiano e per anno (ora di Roma), assegnato alla prima preparazione e poi fisso. Lo scrive solo `reserve_quote_number` (security definer, solo preventivi di chi chiama, lock per non dare due volte lo stesso numero). Aprire il pannello quindi consuma un numero anche se poi non si invia.
- **Dopo la condivisione** (`sendPatch`): Bozza → Inviato con la data; già inviato → si aggiorna la data (il "Da sollecitare" riparte); accettato o rifiutato → stato e data restano, cambia solo la copia. In tutti i casi il sopralluogo si chiude e il preventivo si blocca (vedi [Sopralluogo](../sopralluogo/README.md)), tranne con vocali ancora in elaborazione. Chiudere il menu senza scegliere non segna niente.
- **Copia di ciò che è partito** (`sent_snapshot`, versione `v: 1`): dati del preventivo, impresa e cliente come li ha ricevuti il cliente. La scheda mostra numero e data d'invio (`SentInfo`), il link al PDF inviato e "Modificato dopo l'invio" quando il contenuto per il cliente è cambiato (`changedSince`: contano nome del cliente, luogo dei lavori, righe, compreso, non compreso, condizioni; non contano numero, data, dati dell'impresa, indirizzo e dati fiscali del cliente; nelle copie salvate prima del luogo dei lavori l'indirizzo del cliente era quello del cantiere e `parseSnapshot` lo legge come luogo dei lavori; il confronto ignora l'ordine delle chiavi, che il database cambia quando salva la copia).
- **PDF** (`@react-pdf/renderer`, grafica "A · Classico"): caratteri Source Serif 4 (nome dell'impresa, numero, gruppi, totale, "Stato dei luoghi") e Inter (testo), file TTF della parte latina in `src/modules/invio/fonts/` con le licenze OFL, portati nella funzione del PDF da `outputFileTracingIncludes` in `next.config.ts`; colori `PDF_COLORS` in `theme.ts` (inchiostro caldo e grigi tenui, il PDF resta bianco). In alto logo (solo PNG/JPG) o nome dell'impresa grande, indirizzo · P.IVA, contatti; a destra "PREVENTIVO" e "N. 2026-007" (o "Bozza"); una riga scura. Poi tre colonne: Cliente (nome, indirizzo, C.F. e P.IVA se ci sono), Luogo dei lavori (l'indirizzo del sopralluogo, se c'è), Data. Le note per il cliente in corsivo come frase ("Stato dei luoghi: …"). Una tabella # · Descrizione · Quantità · Prezzo · Importo: numero della riga (1, 2, 3… nell'ordine dei gruppi, lo stesso della scheda del sopralluogo; non entra nella copia inviata), sotto la descrizione il dettaglio e "Materiale compreso: …" (o solo "Materiale compreso"); quantità con l'unità, al singolare "1 ora", "1 giornata" (`quantityText`); prezzo senza simbolo, importo in euro. I gruppi di "Dettaglio dei prezzi" (per stanza, per tipo) hanno il nome e il subtotale sulla stessa riga, una volta sola; nei gruppi "solo il totale" le caselle dei prezzi restano vuote, e se tutto è "solo il totale" le colonne Prezzo e Importo spariscono. Totali a destra (totale lavori e sconto se c'è, imponibile, IVA, "Totale IVA inclusa" grande con riga doppia sotto): vanno a capo insieme all'ultima riga, quindi non restano mai soli in cima a una pagina. Sotto, affiancati, Compreso nel prezzo, Non compreso, Condizioni; poi lo spazio per data e firma di accettazione; in fondo impresa · numero e "Pagina 1 di 2". Niente sillabazione. Le lettere che i caratteri non hanno (Š, Ž…) si scrivono senza segno (`pdfText`). La firma si toglie in Profilo › Prezzi (`pdf_signature`); le copie salvate prima che esistesse l'opzione la mostrano. `pdfText` sostituisce i caratteri che il PDF non sa scrivere (−, emoji…). Nome del file: "Preventivo 2026-001 - Anna.pdf".

## Come si prova

1. Profilo › Dati dell'impresa: nome e logo PNG. Apri un sopralluogo con voci prezzate.
2. "Invia al cliente": il pannello prepara il PDF; Vedi PDF mostra il numero, il logo e la firma.
3. Condividi → WhatsApp a te stesso: il preventivo diventa "Inviato" con la data.
4. Cambia una quantità: la scheda dice "Modificato dopo l'invio"; il PDF inviato (dal link) è quello di prima.
5. Test: `data.test.ts` (numero, nome file, testo per il PDF, copia, cambiato dopo l'invio, copie vecchie senza materiale compreso), `pdf.test.ts` (il PDF si genera, firma sì/no, caratteri strani, materiale compreso in ogni vista, il totale mai da solo su una pagina, "1 giornata"; il testo si legge con le tabelle ToUnicode dei caratteri incorporati), `send.test.ts` (stati dopo l'invio); [supabase/tests/rls_quotes.sql](../../supabase/tests/rls_quotes.sql) (numero non scrivibile dall'app, altro artigiano), deve finire con `OK`.

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "PDF condiviso dal telefono, numero all'apertura del pannello".

## Trappole note / attenzioni

- Su iPhone `navigator.share` con file va chiamato subito dopo il tocco: niente attese tra "Condividi" e la condivisione (per questo il PDF si prepara prima).
- Il logo WEBP non si legge nel PDF: il bucket `logos` accetta solo PNG e JPG; un logo illeggibile non blocca il PDF.
- Le rotte leggono con i permessi dell'utente: un preventivo di un altro artigiano risulta inesistente (404), e il numero non si assegna.
- `sent_snapshot` è scrivibile dall'app (`grant update`): è la copia di ciò che l'artigiano ha mandato, non una prova verso il cliente.
