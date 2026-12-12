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
- Manodopera calcolata (2026-12-12, [decisione](DECISIONS.md)): il tempo sta sulle voci e l'app fa una sola riga Manodopera alla tariffa a ora (giornata = 8 ore, settimana = 5 giornate, mese = 20); totale scritto a mano o detto a voce che vince sulla somma; manodopera della voce Solo fornitura / A parte / Inclusa; scheda della voce in una pagina con i numeri in celle ([preventivo](docs/preventivo/README.md#manodopera-calcolata)).
- **Finito quando**: dal sopralluogo ottengo il preventivo come lo vedrà il cliente, con totali corretti

## Tappa 6b — Aspetto e interfaccia ✅ (2026-12-08)

- Nuova interfaccia a riquadri scuri (direzione approvata 2026-12-06, [prova visiva](https://claude.ai/artifact/H9xTY1ec8mGLKAersrVzB2)): numeri grandi, un solo colore d'accento, pulsanti tondi. Disposizione: "Registra vocale" fisso in basso, voce che si apre in un pannello dal basso invece dei comandi sempre visibili su ogni riga, schede Voci / Attività / Contesto / Vocali, schermata di registrazione con tempo grande.
- Tutti i colori sono variabili calcolate in un punto solo (`theme.ts`), compresi manifest, icona e colore della barra del telefono.
- Impostazioni → Aspetto: fondo a scelta tra Grafite, Ardesia, Notte, Chiaro (mai libero, il Chiaro serve sotto il sole); accento tra 6 pronti oppure "Il tuo colore" libero, corretto da solo se non si legge sul fondo. Salvato nel profilo, applicato già al caricamento della pagina. Dal 2026-12-11 sostituito da due temi fissi, Grafite e Chiaro, con il tasto sole/luna accanto all'ingranaggio (vedi DECISIONS.md).
- Il preventivo per il cliente resta bianco e neutro (logo e colore dell'impresa nel PDF: dopo).
- **Prima del PDF** perché tocca tutte le schermate, preventivo compreso: farla dopo vorrebbe dire rifare due volte la stessa parte.
- **Finito quando**: su telefono (anche iOS Safari) tutte le schermate usano la nuova interfaccia, cambio fondo e accento dalle impostazioni e la scelta resta dopo il riaccesso

## Tappa 6c — Stato, attività e statistiche ✅ (2026-12-08)

- Stato del preventivo (bozza, inviato, accettato, rifiutato con motivo) cambiato a mano dal preventivo; il follow-up non è uno stato ma un promemoria "Da sollecitare" dopo 7 giorni dall'invio.
- Home: ricerca e Filtri sopra l'elenco e striscia del mese, nuovo sopralluogo dal microfono al centro della barra in basso; sopralluogo scritto dal + verde della Home; sezione Attività con le date (Scadute, Oggi, Domani, Più avanti, Senza data), attività anche senza sopralluogo e numero rosso sulla barra; nelle righe del sopralluogo tieni premuto e trascina per riordinare, scorri a sinistra per eliminare (con Annulla), attività scorrendo Fatta / Domani (barra in basso: Home, Attività, Clienti, Listino; "Impostazioni" dall'ingranaggio in alto a destra: dati dell'impresa, abbonamento, Tariffe e ricarichi, Documento PDF, Statistiche, Esci; accanto all'ingranaggio il tasto sole/luna del tema); pagina Statistiche dell'anno.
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

## Ordine da qui in avanti

Decisione: [DECISIONS.md](DECISIONS.md), voce "Partenza dagli store: prova con TestFlight e test chiuso, lancio pubblico con i pagamenti". I tester installano l'app dagli store fin dalla prova gratuita, con i canali di prova di Apple e Google; la pubblicazione per tutti arriva insieme ai pagamenti veri. Ordine: 9-0 → 9a → 9b → 9t → 10 (insieme a M1) → 11 → M2 → 12 → 13. Gli account sviluppatore sono intestati all'utente come persona fisica.

## Tappa 9-0 — Navigazione fluida ✅ (2026-12-11)

Decisione: [DECISIONS.md](DECISIONS.md), voce "Navigazione fluida: schermate sul telefono, dati in memoria sul telefono".

- Le schermate le disegna il telefono e leggono i dati da Supabase (RLS); gli ultimi dati restano salvati sul telefono (TanStack Query), la schermata compare subito e si aggiorna da sola. Restano sul server solo le rotte `/api` (trascrizione, AI, PDF, Stripe, mail) e le pagine dell'Abbonamento (Stripe). Alla primissima apertura il marchio, mai schede grigie; la sagoma delle pagine e la memoria di 30 secondi del router sono tolte.
- A pezzi, ognuno provato sul telefono: 1) barra in basso (Home, Attività, Clienti, Listino) ✅ 2026-12-11 ([docs/memoria](docs/memoria/README.md)); 2) scheda del sopralluogo e del cliente, con le schede dei lavori recenti preparate in anticipo ✅ 2026-12-11; 3) Impostazioni, Statistiche e Nuovo cliente ✅ 2026-12-11.
- **Sblocca**: la scelta della 9a tra "l'app contiene i file" e "apre il sito online". **Non serve ancora**: lavoro tutto offline, app degli store.
- **Finito quando**: sul telefono passo tra tutte le schermate senza mai vedere una sagoma o una pagina vuota, una modifica resta visibile ovunque, e all'uscita dall'account i dati salvati sul telefono spariscono.

## Tappa 9 — App negli store (in corso)

Decisione e motivi: [DECISIONS.md](DECISIONS.md), voce "App negli store (Android e iPhone) con Capacitor". Identificativo dell'app negli store in [notes/rebrand-dexsite.md](notes/rebrand-dexsite.md).

- **9a Prova di fattibilità.** App minima su telefono vero, Android e iPhone (si annota il modello e la versione di iOS): apre Dexsite, registra più vocali con schermo bloccato e cambio di app, lavora in modalità aereo, gesti come sul sito. Criteri scritti nella decisione. Sblocca la scelta tra "l'app contiene i file" e "apre il sito online". Il progetto di prova c'è già in `apps/mobile` (fuori dal repo). Non serve ancora: pagamenti, schede store.
  - **Finito quando**: sì o no scritto, con il motivo, e l'utente ha giudicato la sensazione con il telefono in mano.
- **9b Guscio e build.** Progetto Capacitor nel repo, icone, schermata iniziale, permessi, build Android e iPhone (iPhone in cloud, senza Mac). Dentro: i componenti nativi dei Pareri (segnalazione dopo uno screenshot, voto dello store, vedi [docs/pareri](docs/pareri/README.md)).
  - **Finito quando**: installo l'app su un telefono vero e funziona come la PWA.
- **Ambiente di prova** ✅ 2026-12-11. Ogni modifica sta su un branch, con il suo indirizzo di anteprima e il database di prova; agli utenti arriva solo dopo il via ([docs/ambiente](docs/ambiente/README.md)). È pronto prima dei tester.
- **9t Canali di prova.** Account sviluppatore Apple (99 $/anno) e Google (25 $), a nome dell'utente come persona fisica; TestFlight con link pubblico su iPhone, test chiuso di Google Play su Android (per gli account personali nuovi Google chiede circa 12 tester per 14 giorni prima di pubblicare: da verificare sul testo ufficiale); schede minime, privacy e pagina di supporto (`/supporto`) già pronte. TestFlight dice presto se Apple accetta l'app che apre il sito (linea guida sulle funzioni minime).
  - **Finito quando**: un tester installa l'app da TestFlight e da Google Play con un link e si registra.

## Tappa 10 — Prova gratuita con i primi artigiani (in corso)

- Abbonamento spento online (`BILLING_ENABLED` assente): nessun banner, nessun blocco; Impostazioni › Abbonamento dice "Versione di prova · gratuita, tutto incluso" e che prima di far pagare si avvisa con largo anticipo.
- Pronto per invitare: email di conferma e "password dimenticata" in italiano con il marchio, mittente `noreply@mail.dexsite.it` via Resend ([docs/auth](docs/auth/README.md)); privacy e condizioni per la prova; Pareri con la mail a info@dexsite.it ([docs/pareri](docs/pareri/README.md)).
- I tester installano l'app dai canali di prova della 9t (il sito resta per chi non può).
- **Invita un collega, fase 1** (modulo Inviti): link personale da condividere dal telefono, in Impostazioni e una sola volta dopo il primo preventivo inviato; il link apre una pagina del sito che tiene il codice e porta a registrazione e download; si salva chi ha invitato chi. Nessun premio. Serve anche a trovare i tester che Google chiede.
- 5–10 artigiani veri usano l'app sui loro sopralluoghi; si annota cosa usano, dove si bloccano e se pagherebbero.
- **Finito quando**: almeno 3 artigiani hanno fatto preventivi veri con l'app per qualche settimana e almeno uno dice che pagherebbe.

## Tappa M — Monitoraggio (pannello unico)

Decisioni: [DECISIONS.md](DECISIONS.md), voci "Monitoraggio: pannello unico su PostHog e costo di ogni vocale nel database" e "Errori automatici su PostHog al posto di quelli fatti in casa".

- **M1 (insieme alla tappa 10, prima dei tester).**
  - Dopo ogni vocale l'app salva nel database il consumo (secondi di audio per Deepgram, token per OpenAI) e il costo in euro, con `owner_id` e il vocale di origine. Oggi questo dato non viene salvato.
  - PostHog (server in Europa) con un pannello unico: registrati, attivi (oggi, 7 e 30 giorni), percorso registrato → primo vocale → primo preventivo inviato, chi torna dopo 1, 2 e 4 settimane, spesa per ogni utente e spesa totale del mese. L'utente si identifica con il suo id, mai con la mail; registrazione delle sessioni spenta; una riga nella privacy.
  - Tetto di spesa e avviso via mail sui pannelli di Deepgram e OpenAI (senza codice).
  - Errori su PostHog al posto di `ErrorCatcher` e `app_errors` (modulo Pareri): browser e server, lavori in sottofondo compresi (trascrizione, estrazione, PDF); source map caricate a ogni deploy; invii dal nostro dominio (proxy) per non farli fermare dai blocchi pubblicità; niente mail né testi dei vocali dentro gli errori; mail per ogni errore nuovo o che torna. La pagina di errore tiene "Segnala il problema" e allega il codice dell'errore di PostHog. Primo passo: provare che un errore del server di Next.js arrivi leggibile (file e riga veri); se no, Sentry con una nuova voce in DECISIONS. `app_errors`, i suoi trigger e `ErrorCatcher` si tolgono dopo che PostHog riceve errori veri in produzione.
  - Crash nativi dell'app degli store: si leggono dalle console di Google Play e App Store Connect (senza codice).
  - **Sblocca**: sapere quanto costa davvero un artigiano al mese prima di fissare i prezzi della tappa 11, e accorgersi degli errori dei tester prima che li segnalino. **Non serve ancora**: incassi, disdette.
  - **Finito quando**: dal pannello vedo quanti tester usano l'app e quanto è costato ognuno questo mese, e un errore finto del server mi arriva per mail con file e riga veri.
- **M2 (dopo la tappa 11, prima del lancio pubblico).**
  - RevenueCat collegato a PostHog: nuovi abbonati, disdette, incasso del mese, guadagno per utente (quanto paga meno quanto costa).
  - Avviso sul telefono se app.dexsite.it non risponde (UptimeRobot o simile, gratuito).
  - **Finito quando**: nello stesso pannello vedo abbonati, disdette e guadagno per utente, e un'interruzione finta mi arriva come avviso.

## Tappa 11 — Pagamenti veri (forfettario, sito e store)

- **Dal commercialista**: apertura della partita IVA in regime forfettario, codice ATECO e contributi INPS (gestione commercianti con minimi fissi o gestione separata in percentuale), conferma di Fatture in Cloud per la fattura elettronica (vedi [notes/prima-dei-pagamenti-veri.md](notes/prima-dei-pagamenti-veri.md)), vendita anche ai privati.
- **Già costruito (spento)**: dati di fatturazione chiesti nell'app prima di pagare (azienda o privato, controllati), riepilogo, Stripe solo per la carta, "Dati di fatturazione" e "Pagamenti e fatture", prezzi senza IVA, fattura elettronica con Fatture in Cloud a ogni pagamento (vedi [docs/abbonamento/README.md](docs/abbonamento/README.md)).
- **Acquisto nell'app (ex 9c)**: abbonamento con Apple e Google tramite RevenueCat, Stripe resta sul sito (decisione "Pagamento negli store" in [DECISIONS.md](DECISIONS.md)); `billing` sa da dove arriva il pagamento; per chi paga dagli store la schermata Abbonamento porta alle impostazioni del telefono. Prima di costruire si verificano commissioni e contratti ufficiali ([notes/regole-store.md](notes/regole-store.md)). Da chiarire col commercialista: come si fattura quello che incassano Apple e Google.
- **Fatture in Cloud**: account con fattura elettronica e accesso per i programmi, azienda in forfettario; mettere `FIC_ACCESS_TOKEN`, `FIC_COMPANY_ID`, `FIC_VAT_ID` e provare la prima fattura vera (campi, aliquota 0%, marca da bollo) con il commercialista.
- **Condizioni di vendita** con il recesso di 14 giorni per i privati.
- **Sito**: riscrivere le parti che oggi parlano solo della prova gratuita (pulsanti, riquadro Provalo, domanda "Quanto costa?", descrizione per Google) con prova, abbonamento, fattura e disdetta, e mettere i prezzi su una pagina pubblica per Stripe ([docs/sito](docs/sito/README.md)).
- **Prezzi nuovi: 29 € al mese e 290 € all'anno** (deciso il 2026-12-10: in forfettario senza IVA resta lo stesso incasso di 35 € IVA inclusa). Su Stripe vanno creati due prezzi nuovi e messi in `STRIPE_PRICE_ID` e `STRIPE_PRICE_ID_ANNUAL`, e gli stessi prezzi negli store; poi testi, test e una voce in DECISIONS.md.
- **Account Stripe vero** con i dati fiscali, prezzi reali, webhook, pagina di presentazione.
- **Passaggio dei tester**: avviso in app e per email almeno 2 settimane prima; la data di fine prova di chi ha provato si sposta (30 giorni dal lancio) o si offre un prezzo da fondatore; poi `BILLING_ENABLED=true`.
- **Finito quando**: il primo artigiano paga dall'app (Apple o Google) o dal sito, riceve la fattura elettronica e lo stato si riflette nell'app.

## Tappa 12 — Lancio pubblico negli store (ex 9d)

- Schede complete degli store (testi, immagini, categoria), revisione completa di Apple e Google, pubblicazione per tutti; i tester passano dalla versione di prova a quella pubblica.
- La pagina di presentazione accende gli store: i passi sono in "Pagina di presentazione al lancio" qui sotto.
- **Finito quando**: l'app è scaricabile da tutti dagli store e si può abbonare.

## Tappa 13 — Invita un collega, fase 2 (con i primi abbonati)

- "Un mese gratis a te e al tuo collega" quando il collega paga il primo mese; il mese si dà con i permessi in regalo di RevenueCat, che valgono qualunque sia il pagamento (Apple, Google, Stripe); al massimo 12 mesi accumulati; niente premio tra account con la stessa carta o lo stesso telefono. Valgono anche gli inviti fatti nella fase 1.
- **Finito quando**: un collega invitato paga e tutti e due vedono il mese gratis nell'app.

## Esplicitamente rimandato

- Da aggiungere solo se l'uso vero lo chiede (decisione 2026-12-05): misure degli ambienti e calcolo dei mq, attributi categoria e tipo, date e promemoria delle attività, IVA per tipo di voce, versioni del preventivo, tracciamento apertura mail, import del listino da Excel, materiali composti, calcolatore del costo orario
- Team e ruoli, cioè più persone nello stesso account (utente singolo per ora). Gli inviti tra colleghi sono un'altra cosa: modulo Inviti, tappe 10 e 13
- Admin/back-office con azioni sugli utenti (si fanno dai pannelli di Supabase, Stripe e RevenueCat), API pubblica. I numeri dell'app stanno nella tappa M
- Billing a consumo

## Da chiudere prima del lancio

- App web pensata per il computer (spaziature e layout per schermi larghi, registrazione comoda da lì): decisa il 2026-12-11, da progettare e mettere in una tappa ([notes/app-da-computer.md](notes/app-da-computer.md)). Serve perché dalla pagina di presentazione chi è al computer va alla registrazione nel browser
- Privacy e condizioni: testo completo (2026-12-10), da far verificare a un professionista
- Eseguire il test `supabase/tests/rls_profiles.sql` e `rls_billing.sql` (e quelli delle nuove tabelle) prima di ogni rilascio
- Intestatario degli account Apple e Google: l'utente come persona fisica (deciso 2026-12-10); forma legale con cui incassare alla tappa 11
- Nome e marchio scelti: **Dexsite** (decisione "Nome Dexsite e marchio" in [DECISIONS.md](DECISIONS.md)), già nell'app. Restano: comprare dexsite.app (dexsite.it c'è, con info@dexsite.it e mail.dexsite.it su Resend), deposito del marchio, e gli altri posti dove c'è ancora il vecchio nome ([notes/rebrand-dexsite.md](notes/rebrand-dexsite.md)). Prezzi su una pagina pubblica per Stripe (la presentazione non li mostra) e fattura elettronica allo SDI prima dei pagamenti veri: tappa 11 e [notes/prima-dei-pagamenti-veri.md](notes/prima-dei-pagamenti-veri.md)
- **Pagina di presentazione al lancio** ([docs/sito](docs/sito/README.md), [notes/sito-seo.md](notes/sito-seo.md)):
  - fatto il 2026-12-11: la pagina è su `dexsite.it` (`www` rimanda lì), con gli store spenti ([docs/sito](docs/sito/README.md));
  - quando un'app è pubblica: id vero dell'App Store in `STORE_LINKS` e store acceso in `STORES_LIVE` (`apps/web/src/modules/sito/links.ts`); controllare che il link di Google Play (`it.dexsite.app`) apra la scheda;
  - prova su un iPhone vero: "Prova gratis" deve aprire l'App Store, la scena deve girare liscia in Safari;
  - fatto il 2026-12-11: sito registrato su Google Search Console e Bing Webmaster con la sitemap `https://dexsite.it/sitemap.xml`; l'anteprima del link su WhatsApp funziona (immagine chiara con la scritta). Da fare il 2026-12-26 (promemoria programmato): controllare in Search Console che `dexsite.it/` risulti indicizzata;
  - testi delle schede negli store: bozza in [notes/schede-store.md](notes/schede-store.md);
  - badge degli store salvati sul nostro server invece che presi da Apple e Google (serve l'ok per scaricarli);
  - le domande "Come si disdice?" e "Posso usarlo anche dal computer?" devono restare vere: disdetta dall'app negli store (tappa 11) e app web per il computer (sopra);
  - dopo: pagine per mestiere e guide ([notes/sito-seo.md](notes/sito-seo.md)).
