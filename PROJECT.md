# Dexsite

> Indice del progetto. Descrive lo stato attuale del sistema — non i piani.
> Ultimo allineamento: 2026-12-11

## Cos'è

App per artigiani: durante il sopralluogo (anche senza rete) l'artigiano registra più vocali; a ogni vocale un documento vivo a tre zone (Contesto, Voci di preventivo, Attività) si aggiorna. A sopralluogo chiuso mette prezzi (proposti dal suo listino), ordine, IVA, sconto e condizioni; il preventivo esce in PDF e parte dal menu "Condividi" del telefono (WhatsApp, Mail). Modello: abbonamento flat mensile.

## Scala e vincoli

- Team: 1 persona
- Scala attuale: micro-SaaS
- Stack: Next.js (PWA) + Supabase + Deepgram + OpenAI

## Architettura in breve

Monolite Next.js (PWA mobile-first) su PaaS, Supabase per auth, Postgres e storage audio. Tenancy shared schema con `owner_id` + RLS (un account = un'attività). Trascrizione (Deepgram) ed estrazione (OpenAI) in job asincroni. La registrazione è offline-first (coda locale nel browser). Le schermate dell'app le disegna il telefono, con i dati letti da Supabase e tenuti in memoria sul telefono ([docs/memoria](docs/memoria/README.md)); sul server restano le rotte `/api` (trascrizione, AI, PDF, Stripe, mail) e le pagine dell'Abbonamento. App negli store (Android e iPhone) con Capacitor dallo stesso codice, dopo una prova di fattibilità: i tester la installano dai canali di prova (TestFlight, test chiuso di Google Play), il lancio pubblico arriva con i pagamenti (tappe 9-12 della [ROADMAP](ROADMAP.md)); il sito resta come porta d'ingresso.

## Moduli

| Modulo | Responsabilità | Stato | Docs |
|---|---|---|---|
| Fondamenta | Repo, deploy, CI | attivo | [README](docs/fondamenta/README.md) |
| Auth | Registrazione, accesso, conferma email e password dimenticata (Supabase Auth) | attivo | [README](docs/auth/README.md) |
| Tenancy | Isolamento dati per attività (`owner_id` + RLS) | attivo | [README](docs/tenancy/README.md) |
| Clienti | Anagrafica cliente con indirizzo e dati fiscali; l'indirizzo dei lavori sta sul sopralluogo | attivo | [README](docs/clienti/README.md) |
| Sopralluogo | Sessione aperta/chiusa, vocali in sequenza, coda offline (registra senza rete, invia appena c'è connessione); foto per voce e del sopralluogo, solo per l'artigiano | attivo | [README](docs/sopralluogo/README.md) |
| Storage | Salvataggio file audio e foto (vedi Sopralluogo) | attivo | [README](docs/sopralluogo/README.md) |
| Job asincroni | Stato di elaborazione per vocale su `voice_notes` e rotta server con presa in carico atomica e ripresa (nessuna coda dedicata) | attivo | [README](docs/documento/README.md) |
| Documento sopralluogo | Documento vivo a 3 zone (Contesto, Voci, Attività): righe con origine, ambiente facoltativo, attributi, flag "toccata a mano", ordine, nota "PDF / interna", spostamento tra zone; aggiunta a mano dal + verde con ricerca nel listino | attivo | [README](docs/documento/README.md) |
| Estrazione | Trascrizione (Deepgram) + estrazione AI (OpenAI) che alimenta il documento con merge non distruttivo | attivo | [README](docs/documento/README.md) |
| Attività | Terza zona del documento, collegabile a una voce (`blocca il prezzo`); mancano scadenze e promemoria | parziale | [README](docs/documento/README.md) |
| Listino | Voci personali di tre tipi da scegliere (manodopera, eventualmente "+ materiale" con il nome del materiale; materiale; spesa) con prezzi, unità e sinonimi; ricarico, arrotondamento, tariffe a ora e a giornata e costo orario nel profilo (Impostazioni › Tariffe e ricarichi), validi per i preventivi da preparare, fissati su ognuno quando esce; parte vuoto e cresce con l'uso; abbina le voci estratte (certo con la stessa unità, identico o "Forse…?") mostrando le parole dette; prezzo effettivo di ogni riga | attivo | [README](docs/listino/README.md) |
| Preventivo | Preventivo come lo vede il cliente, nella scheda del sopralluogo: dettagliato, per ambiente, per categoria (lavori, materiali, spese) o solo totale, materiale compreso sulla manodopera, IVA, sconto calcolato dal prezzo finale, compreso/non compreso e condizioni (predefiniti dal profilo), avvisi; totali, costi e margine per l'artigiano | attivo | [README](docs/preventivo/README.md) |
| Stato e statistiche | Stato del preventivo (bozza, inviato, accettato, rifiutato con motivo), Home divisa per giorno con cliente e titolo del lavoro (proposto dall'AI a fine sopralluogo), ricerca e Filtri (stato, da sollecitare), sopralluogo scritto dal + della Home, sezione Attività con le date (anche senza sopralluogo, numero rosso su scadute e di oggi), attività scorrendo la riga Fatta / Domani e "Da sollecitare" dopo 7 giorni, statistiche dell'anno | attivo | [README](docs/stato/README.md) |
| Aspetto | Interfaccia a riquadri, colori calcolati in un punto solo con contrasto garantito, due temi (Grafite e Chiaro) cambiati dal tasto sole/luna e salvati nel profilo, barra in basso e icone; marchio Dexsite (scritta con il logo come d, logo da solo, icone dell'app, favicon) all'ingresso, nelle schermate vuote e in fondo alle Impostazioni; logo dell'impresa in Home | attivo | [README](docs/aspetto/README.md) |
| Export e invio | PDF del preventivo in formato telefono a sezioni fisse (oggetto, impresa e cliente, totale in alto, note, lavori, condizioni, firma facoltativa; logo, numero progressivo per anno; "Preparato con dexsite" sempre in fondo) condiviso dal menu del telefono; copia di ciò che è partito, "Inviato" automatico, "Modificato dopo l'invio". Niente mail dal server né tracciamento apertura | attivo | [README](docs/invio/README.md) |
| Billing | Abbonamento a 35 €/mese o 350 €/anno (Stripe Checkout e webhook; cambio piano, disdetta, riattivazione, dati di fatturazione e pagamenti dentro l'app; fattura elettronica con Fatture in Cloud), prova di 30 giorni senza carta, blocco di AI e invio del PDF quando non è attivo | costruito e provato in sandbox; spento online (`BILLING_ENABLED`) durante la prova gratuita, si accende con la partita IVA (tappa 11) | [README](docs/abbonamento/README.md) |
| Guida al primo accesso | Il primo preventivo fatto davvero, un tocco per passo sui tasti veri, e il riquadro "Per iniziare" in Home | attivo | [README](docs/guida/README.md) |
| Pareri | Segnala un problema e Proponi un'idea da Impostazioni (screenshot, ultime schermate e telefono allegati, mail con risposta all'artigiano), errori dell'app registrati da soli, voto "Ti trovi bene?" una volta sola, pagina `/supporto`; nell'app degli store la segnalazione dopo uno screenshot | attivo (componenti nativi da portare nel guscio alla tappa 9b) | [README](docs/pareri/README.md) |
| Memoria (navigazione fluida) | Schermate disegnate dal telefono, dati letti da Supabase e salvati sul telefono (TanStack Query, legati all'account), aggiornati in sottofondo; niente sagoma | attivo (tutte le schermate tranne l'Abbonamento, che parla con Stripe dal server) | [README](docs/memoria/README.md) |
| Ambiente di prova | Ogni branch con il suo indirizzo di anteprima su Vercel e il database Supabase di prova (`dexsite-prova`), striscia PROVA nell'app; in produzione solo dopo il via | attivo | [README](docs/ambiente/README.md) |
| Sito | Pagina di presentazione su dexsite.it nello stesso progetto (proxy per indirizzo): telefono con la scheda vera dell'app dal vocale al preventivo inviato, prova gratis verso lo store giusto o la registrazione, niente prezzi, dati per Google, solo dexsite.it indicizzato | attivo su dexsite.it (www rimanda lì); store spenti (`STORES_LIVE`) finché le app non sono pubblicate: prova gratis nel browser | [README](docs/sito/README.md) |
| App negli store | Guscio Capacitor per Android e iPhone, canali di prova, pagamento negli store, pubblicazione | da fare (tappa 9: prova di fattibilità, guscio, canali di prova; pagamento alla 11, lancio alla 12) | [ROADMAP](ROADMAP.md) |
| Monitoraggio | Pannello unico su PostHog (registrati, attivi, percorso, chi torna, abbonati e disdette) e costo di Deepgram e OpenAI salvato per ogni vocale, quindi spesa e guadagno per utente; errori del sito e del server su PostHog, che prenderanno il posto di quelli registrati oggi dal modulo Pareri | da fare (M1 con la tappa 10, M2 dopo la 11) | [ROADMAP](ROADMAP.md) |
| Inviti | Link personale "Invita un collega" da condividere, traccia chi ha invitato chi; dalla fase 2 un mese gratis a tutti e due quando il collega paga | da fare (fase 1 nella tappa 10, fase 2 alla tappa 13) | [ROADMAP](ROADMAP.md) |

## Documenti

- [DECISIONS.md](DECISIONS.md) — log delle decisioni architetturali (append-only)
- [ROADMAP.md](ROADMAP.md) — ordine di implementazione dei moduli
- `notes/` — idee non ancora decise
