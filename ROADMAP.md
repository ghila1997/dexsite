# Roadmap di implementazione — Dexsite

> Ordine di costruzione dei moduli, motivato dalle dipendenze.
> Ogni modulo si approfondisce in sessione dedicata ("approfondiamo il modulo X").

## Tappa 1 — Fondamenta ✅ (2026-12-01)

- Scheletro repo (Next.js + Supabase), deploy in produzione di un "hello world", CI minima. Opzionale: prototipo UI del flusso come artifact.
- **Sblocca**: tutto il resto. **Non serve ancora**: auth, AI, billing.
- **Finito quando**: un commit su main arriva in produzione da solo (verificato 2026-12-01)

## Tappa 2 — Auth + Tenancy ✅ (2026-12-01)

- Accesso con email e password, `owner_id` + RLS su ogni tabella.
- **Sblocca**: qualsiasi dato per-utente
- **Finito quando**: due utenti di prova non vedono i dati l'uno dell'altro

## Tappa 3 — Clienti e sopralluogo ✅ (2026-12-01)

- Anagrafica cliente/cantiere; sessione di sopralluogo con più vocali in sequenza, salvataggio audio e **coda offline** (registro senza rete, l'invio parte appena c'è connessione; su iOS a app aperta). Nessuna AI ancora. Le foto, rimandate qui, sono arrivate il 2026-12-07 (vedi Sopralluogo).
- **Sblocca**: la materia prima per l'estrazione. **Non serve ancora**: trascrizione, documento, preventivo.
- **Finito quando**: da telefono (anche iOS Safari) registro più vocali, anche in modalità aereo, e al ritorno della rete li ritrovo salvati

## Tappa 4 — Documento vivo (trascrizione + estrazione) ✅ (2026-12-05)

- Job asincroni: Deepgram trascrive, OpenAI popola le tre zone (Contesto, Voci con ambiente/quantità/unità/note, Attività collegabili alle voci). Merge non distruttivo: le righe toccate a mano non si sovrascrivono. Voci escluse, misure sull'ambiente, nota "PDF / interna", spostamento tra zone, campi del Contesto compilabili con un tap.
- **Finito quando**: parlo un vocale e dopo poco vedo il documento aggiornato, correggo e riordino righe, parlo un secondo vocale e le mie modifiche restano (aha moment)

## Tappa 5 — Listino semplice e prezzi sulle righe ✅ (2026-12-05)

- Voce di listino: nome, unità, prezzo di vendita; facoltativi costo materiale e ore per unità. Un solo costo orario (nel profilo). Sulle righe: prezzo unitario, costo materiale, ore, copiati dal listino quando si abbina (non cambiano se poi cambia il listino). "Salva nel listino" da una riga; l'AI abbina le voci al listino quando le riconosce. Il prezzo detto a voce si salva come suggerimento, mai applicato da solo. Totale, costi e margine visibili solo all'utente.
- **Finito quando**: dopo un vocale le voci note compaiono già con il prezzo del listino, e vedo totale e margine del sopralluogo

## Tappa 6 — Preventivo ✅ (2026-12-06)

- Raggruppa per ambiente o nessuno; per ogni gruppo "mostra solo il totale" sì/no; un'aliquota IVA per preventivo; note compreso/escluso e condizioni; voci escluse fuori dal totale.
- Prezzi (decisioni 2026-12-06; dal 2026-12-07 ricarico, tariffe e arrotondamento stanno solo nel profilo): ricarico materiali in % e tariffe per preventivo (copiate dal profilo); tariffe al cliente a ora e a giornata, indipendenti, scelte dall'unità della riga; il tempo detto va sulla riga del lavoro (o su una riga "Manodopera" se detto per tutto il lavoro), senza conti fatti dall'AI; prezzo calcolato sulle righe senza prezzo scritto (tariffa, oppure acquisto + ricarico), arrotondamento a scelta (centesimo, 10 centesimi, euro); prezzi scritti fissi. Costo orario facoltativo con spiegazione, senza avvisi se manca. Scheda e preventivo con gli stessi totali. Prova dell'estrazione con l'AI vera (`npm run eval:ai`).
- **Finito quando**: dal sopralluogo ottengo il preventivo come lo vedrà il cliente, con totali corretti

## Tappa 6b — Aspetto e interfaccia ✅ (2026-12-08)

- Nuova interfaccia a riquadri scuri (direzione approvata 2026-12-06, [prova visiva](https://claude.ai/artifact/H9xTY1ec8mGLKAersrVzB2)): numeri grandi, un solo colore d'accento, pulsanti tondi. Disposizione: "Registra vocale" fisso in basso, voce che si apre in un pannello dal basso invece dei comandi sempre visibili su ogni riga, schede Voci / Attività / Contesto / Vocali, schermata di registrazione con tempo grande.
- Tutti i colori sono variabili calcolate in un punto solo (`theme.ts`), compresi manifest, icona e colore della barra del telefono.
- Impostazioni → Aspetto: fondo a scelta tra Grafite, Ardesia, Notte, Chiaro (mai libero, il Chiaro serve sotto il sole); accento tra 6 pronti oppure "Il tuo colore" libero, corretto da solo se non si legge sul fondo. Salvato nel profilo, applicato già al caricamento della pagina.
- Il preventivo per il cliente resta bianco e neutro (logo e colore dell'impresa nel PDF: dopo).
- **Prima del PDF** perché tocca tutte le schermate, preventivo compreso: farla dopo vorrebbe dire rifare due volte la stessa parte.
- **Finito quando**: su telefono (anche iOS Safari) tutte le schermate usano la nuova interfaccia, cambio fondo e accento dalle impostazioni e la scelta resta dopo il riaccesso

## Tappa 6c — Stato, attività e statistiche ✅ (2026-12-08)

- Stato del preventivo (bozza, inviato, accettato, rifiutato con motivo) cambiato a mano dal preventivo; il follow-up non è uno stato ma un promemoria "Da sollecitare" dopo 7 giorni dall'invio.
- Home: ricerca e Filtri sopra l'elenco e striscia del mese, nuovo sopralluogo dal microfono al centro della barra in basso; sopralluogo scritto dal + verde della Home; sezione Attività con le date (Scadute, Oggi, Domani, Più avanti, Senza data), attività anche senza sopralluogo e numero rosso sulla barra; nelle righe del sopralluogo tieni premuto e trascina per riordinare, scorri a sinistra per eliminare (con Annulla), attività scorrendo Fatta / Domani (barra in basso: Home, Attività, Clienti, Listino; "Impostazioni" dall'ingranaggio in alto a destra: dati dell'impresa, abbonamento, Tariffe e ricarichi, Documento PDF, Aspetto, Statistiche, Esci); pagina Statistiche dell'anno.
- Con la tappa 7 "Inviato" scatta da solo all'invio dall'app.
- **Finito quando**: segno un preventivo come inviato, accettato o rifiutato, lo ritrovo nei filtri della Home e le statistiche cambiano di conseguenza

## Tappa 7 — PDF e condivisione ✅ (2026-12-07)

- PDF del preventivo condiviso dal menu "Condividi" del telefono (WhatsApp, mail), numero progressivo per anno, copia di ciò che è partito, "Inviato" automatico. Con la tappa: sopralluogo e preventivo in una scheda sola, scelta di come il cliente vede i prezzi, + verde per aggiungere, prezzo finale con sconto calcolato, prezzi e predefiniti solo in Impostazioni (Tariffe e ricarichi, Documento PDF) ([docs/invio](docs/invio/README.md)).
- **Finito quando**: il cliente di prova riceve il PDF su WhatsApp e per mail

## Dopo la tappa 7 — Suggerimento delle ore

- "Resa" facoltativa sulla voce di listino (quanto fai in un'ora o in una giornata); il preventivo propone il tempo dei lavori (ore o giornate) dalle voci più una % di preparazione e pulizia scelta dall'utente. Solo suggerimento, mai applicato da solo.
- **Finito quando**: da un sopralluogo con voci a resa nota il preventivo propone il tempo e un tocco lo applica

## Tappa 8 — Billing (costruita e provata in sandbox 2026-12-10; spenta fino alla tappa 11)

- Abbonamento a piano unico, 35 € al mese o 350 € all'anno, con Stripe Checkout e webhook; prova di 30 giorni senza carta con il banner dei giorni rimasti; scelta del piano con mensile e annuale affiancati; cambio di piano a fine periodo, disdetta, riattivazione e ricevute dentro l'app (Stripe solo per la carta); a prova finita si bloccano AI e invio del PDF, non la lettura ([docs/abbonamento](docs/abbonamento/README.md)). Provato con la sandbox di Stripe anche online. Spento con l'interruttore `BILLING_ENABLED` finché non c'è la partita IVA: tutti usano l'app gratis (tappa 10); si accende alla tappa 11.
- **Finito quando**: un cliente può pagare e lo stato si riflette nell'app (fatto in sandbox; con soldi veri alla tappa 11)

## Tappa 8b — Guida al primo accesso ✅ (2026-12-09)

- Al primo accesso il primo preventivo guidato sui tasti veri (registra, Fine, voce, Salva, Anteprima), poi "Per iniziare" in Home; "Rivedi la guida" in Impostazioni ([docs/guida](docs/guida/README.md)).
- **Finito quando**: un account nuovo arriva al primo preventivo senza spiegazioni da fuori. Provata in locale, tranne la registrazione vera (da provare sul telefono).

## Tappa 9 — App negli store (da fare)

Decisione e motivi: [DECISIONS.md](DECISIONS.md), voce "App negli store (Android e iPhone) con Capacitor". Dopo la prova di Stripe in sandbox e prima del lancio; il nome (Dexsite) serve per la 9b-9d: identificativo dell'app negli store in [notes/rebrand-dexsite.md](notes/rebrand-dexsite.md).

- **9a Prova di fattibilità.** App minima su telefono vero, Android e iPhone (si annota il modello e la versione di iOS): apre Dexsite, registra più vocali con schermo bloccato e cambio di app, lavora in modalità aereo, gesti come sul sito. Criteri scritti nella decisione. Sblocca la scelta tra "l'app contiene i file" e "apre il sito online". Non serve ancora: pagamenti, schede store.
  - **Finito quando**: sì o no scritto, con il motivo, e l'utente ha giudicato la sensazione con il telefono in mano.
- **9b Guscio e build.** Progetto Capacitor nel repo, icone, schermata iniziale, permessi, build Android e iPhone (iPhone in cloud, senza Mac).
  - **Finito quando**: installo l'app su un telefono vero e funziona come la PWA.
- **9c Pagamento negli store.** Acquisto nell'app con Apple e Google tramite RevenueCat, Stripe resta sul sito (decisione "Pagamento negli store" in [DECISIONS.md](DECISIONS.md)); `billing` sa da dove arriva il pagamento; schermata Abbonamento che per chi paga dagli store porta alle impostazioni del telefono. Prima di costruire si verificano commissioni e contratti ufficiali.
  - **Finito quando**: dall'app compro l'abbonamento e l'accesso si attiva.
- **9d Pubblicazione.** Account sviluppatore, schede degli store, privacy, test chiuso su Google, TestFlight su Apple, revisione.
  - **Finito quando**: l'app è scaricabile dagli store.

## Ordine da qui in avanti

Decisione: [DECISIONS.md](DECISIONS.md), voce "Prova gratuita prima della partita IVA, poi forfettario". Prima la prova gratuita con artigiani veri (tappa 10), poi i pagamenti veri (tappa 11), poi la pubblicazione negli store (9c-9d). La prova di fattibilità e il guscio dell'app (9a-9b) si possono fare durante la tappa 10.

## Tappa 10 — Prova gratuita con i primi artigiani (in corso)

- Abbonamento spento online (`BILLING_ENABLED` assente): nessun banner, nessun blocco; Impostazioni › Abbonamento dice "Versione di prova · gratuita, tutto incluso" e che prima di far pagare si avvisa con largo anticipo.
- Prima di invitare: email di conferma e "password dimenticata" col nostro mittente e senza il limite orario di Supabase (dominio + SMTP), privacy e condizioni minime per una prova gratuita, un modo semplice per mandare un parere (fatto il 2026-12-10: modulo Pareri, [docs/pareri](docs/pareri/README.md); mancano le variabili della mail su Vercel).
- 5–10 artigiani veri usano l'app sui loro sopralluoghi; si annota cosa usano, dove si bloccano e se pagherebbero.
- **Finito quando**: almeno 3 artigiani hanno fatto preventivi veri con l'app per qualche settimana e almeno uno dice che pagherebbe.

## Tappa 11 — Pagamenti veri (forfettario)

- **Dal commercialista**: apertura della partita IVA in regime forfettario, codice ATECO e contributi INPS (gestione commercianti con minimi fissi o gestione separata in percentuale), conferma di Fatture in Cloud per la fattura elettronica (vedi [notes/prima-dei-pagamenti-veri.md](notes/prima-dei-pagamenti-veri.md)), vendita anche ai privati.
- **Già costruito (spento)**: dati di fatturazione chiesti nell'app prima di pagare (azienda o privato, controllati), riepilogo, Stripe solo per la carta, "Dati di fatturazione" e "Pagamenti e fatture", prezzi senza IVA, fattura elettronica con Fatture in Cloud a ogni pagamento (vedi [docs/abbonamento/README.md](docs/abbonamento/README.md)).
- **Fatture in Cloud**: account con fattura elettronica e accesso per i programmi, azienda in forfettario; mettere `FIC_ACCESS_TOKEN`, `FIC_COMPANY_ID`, `FIC_VAT_ID` e provare la prima fattura vera (campi, aliquota 0%, marca da bollo) con il commercialista.
- **Condizioni di vendita** con il recesso di 14 giorni per i privati.
- **Prezzi nuovi: 29 € al mese e 290 € all'anno** (deciso il 2026-12-10: in forfettario senza IVA resta lo stesso incasso di 35 € IVA inclusa). Su Stripe vanno creati due prezzi nuovi e messi in `STRIPE_PRICE_ID` e `STRIPE_PRICE_ID_ANNUAL`; poi testi, test e una voce in DECISIONS.md.
- **Account Stripe vero** con i dati fiscali, prezzi reali, webhook, pagina di presentazione; nome e marchio definitivi.
- **Passaggio dei tester**: avviso in app e per email almeno 2 settimane prima; la data di fine prova di chi ha provato si sposta (30 giorni dal lancio) o si offre un prezzo da fondatore; poi `BILLING_ENABLED=true`.
- **Finito quando**: il primo artigiano paga con la sua carta, riceve la fattura elettronica e lo stato si riflette nell'app.

## Esplicitamente rimandato

- Da aggiungere solo se l'uso vero lo chiede (decisione 2026-12-05): misure degli ambienti e calcolo dei mq, attributi categoria e tipo, date e promemoria delle attività, IVA per tipo di voce, versioni del preventivo, tracciamento apertura mail, import del listino da Excel, materiali composti, calcolatore del costo orario
- Team, inviti e ruoli (utente singolo per ora)
- Admin/back-office, API pubblica, analytics
- Billing a consumo

## Da chiudere prima del lancio

- Ambiente di prova separato dalla produzione, codice e database: ogni modifica su un branch con il suo indirizzo di prova e un database di prova, agli utenti solo dopo il via ([notes/ambiente-di-prova.md](notes/ambiente-di-prova.md))
- Dominio proprio + SMTP personalizzato (es. Resend, piano gratuito): email di conferma e "password dimenticata" in italiano e col nostro mittente, senza il limite di poche email all'ora di Supabase (pagine e flusso ci sono già: [docs/auth](docs/auth/README.md))
- Privacy e condizioni: completare le parti tra [ ] e farle verificare a un professionista
- Eseguire il test `supabase/tests/rls_profiles.sql` e `rls_billing.sql` (e quelli delle nuove tabelle) prima di ogni rilascio
- Intestatario degli account Apple e Google e forma legale con cui pubblicare e incassare (vedi tappa 9)
- Nome e marchio scelti: **Dexsite** (decisione "Nome Dexsite e marchio" in [DECISIONS.md](DECISIONS.md)), già nell'app. Restano: comprare dexsite.it e dexsite.app, deposito del marchio, e gli altri posti dove c'è ancora il vecchio nome ([notes/rebrand-dexsite.md](notes/rebrand-dexsite.md)). Pagina di presentazione per Stripe e fattura elettronica allo SDI prima dei pagamenti veri: tappa 11 e [notes/prima-dei-pagamenti-veri.md](notes/prima-dei-pagamenti-veri.md)
