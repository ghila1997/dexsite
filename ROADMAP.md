# Roadmap di implementazione — Cantiere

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

- Anagrafica cliente/cantiere; sessione di sopralluogo con più vocali in sequenza, salvataggio audio e **coda offline** (registro senza rete, l'invio parte appena c'è connessione; su iOS a app aperta). Le foto sono rimandate (vedi sotto). Nessuna AI ancora.
- **Sblocca**: la materia prima per l'estrazione. **Non serve ancora**: trascrizione, documento, preventivo.
- **Finito quando**: da telefono (anche iOS Safari) registro più vocali, anche in modalità aereo, e al ritorno della rete li ritrovo salvati

## Tappa 4 — Documento vivo (trascrizione + estrazione) ✅ (2026-12-05)

- Job asincroni: Deepgram trascrive, OpenAI popola le tre zone (Contesto, Voci con ambiente/quantità/unità/note, Attività collegabili alle voci). Merge non distruttivo: le righe toccate a mano non si sovrascrivono. Voci escluse, misure sull'ambiente, nota "PDF / interna", spostamento tra zone, campi del Contesto compilabili con un tap.
- **Finito quando**: parlo un vocale e dopo poco vedo il documento aggiornato, correggo e riordino righe, parlo un secondo vocale e le mie modifiche restano (aha moment)

## Tappa 5 — Attributi delle righe e viste

- Ambienti del sopralluogo come elenco (con misure facoltative: lunghezza, larghezza, altezza, calcolo dei mq fatto dal codice), categoria/lavorazione e tipo (manodopera, materiale, a corpo) come attributi facoltativi delle righe. Il raggruppamento è una vista scelta dall'utente (nessuno, ambiente, categoria; predefinito nessuno); spostamento di più righe insieme; gruppo corrente facoltativo sul registratore. L'AI compila gli attributi solo se detti, non raggruppa mai.
- **Finito quando**: la stessa lista di righe si vede piatta, per ambiente o per categoria, e le misure di un ambiente danno i mq di pareti e soffitto

## Tappa 6 — Prezzi detti e date

- I prezzi detti a voce si salvano come "prezzo suggerito" sulla riga (mai applicati da soli). Le date delle attività ("venerdì") diventano date vere calcolate dal codice rispetto al sopralluogo, con promemoria nell'app.
- **Finito quando**: "chiedere il colore venerdì" compare con la data giusta tra le cose da fare

## Tappa 7 — Foto

- Foto del sopralluogo con ambiente facoltativo, stesso schema dei vocali (bucket privato, coda offline, RLS).
- **Finito quando**: in modo aereo scatto foto e vocali, e al ritorno della rete li ritrovo nel sopralluogo

## Tappa 8 — Qualità dell'estrazione

- Insieme di prova con 10-15 trascrizioni vere, ognuna con le righe attese, e un comando che misura righe giuste, quantità, attributi, nessun prezzo inventato. Glossario di mestiere e parole chiave per Deepgram.
- **Finito quando**: ogni modifica al prompt o al modello si giudica con un numero

## Tappa 9 — Listino, costi e "Come lavoro"

- Materiali propri (costo, unità, fornitore), voci di listino (descrizione per il cliente, unità, categoria, tempo, materiali usati, prezzo fisso o ricarico) con tre livelli di dettaglio a scelta, costo orario e tariffa oraria, ricarico e IVA predefiniti, testi standard. Il listino cresce da solo ("salva nel listino") e si importa da CSV. Preset per mestiere e "ricorda la mia scelta". Dettagli da confermare nel design della tappa.
- **Finito quando**: una voce del listino calcola da sola costo, prezzo e margine, e dopo un vocale le voci riconosciute compaiono già abbinate

## Tappa 10 — Chiusura: prezzi e preventivo

- Prezzi per riga (dal listino, dal suggerito o a mano) copiati nel preventivo (non cambiano se poi cambia il listino); per ogni gruppo della vista scelta: solo totale con sottovoci senza prezzo, oppure prezzi delle righe; arrotondamento del totale del gruppo; vista Conti (costi, margine, lista materiali da comprare); IVA per tipo di voce; compreso/escluso/imprevisti; versioni del preventivo.
- **Finito quando**: chiudo il sopralluogo e arrivo a un preventivo completo con totali corretti e vedo il mio margine

## Tappa 11 — PDF e condivisione

- PDF secondo la vista scelta, condiviso dal menu "Condividi" del telefono (WhatsApp, mail); invio mail con tracciamento apertura facoltativo; promemoria delle attività.
- **Finito quando**: il cliente di prova riceve il preventivo su WhatsApp e per mail

## Tappa 12 — Billing

- Stripe Checkout flat + webhook.
- **Finito quando**: un cliente può pagare e lo stato si riflette nell'app

## Esplicitamente rimandato

- App nativa (Capacitor): solo se la PWA mostra limiti (es. sincronizzazione offline in background su iOS)
- Team, inviti e ruoli (utente singolo per ora)
- Admin/back-office, API pubblica, analytics
- Billing a consumo

## Da chiudere prima del lancio

- SMTP personalizzato (es. Resend con un dominio proprio): sblocca template email, conferma email, "password dimenticata" e il tracciamento apertura dei preventivi
- Pagina "password dimenticata" e conferma email attiva
- Informativa privacy per il tracciamento apertura
- Eseguire il test `supabase/tests/rls_profiles.sql` (e quelli delle nuove tabelle) prima di ogni rilascio
