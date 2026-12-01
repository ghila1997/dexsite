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

## Tappa 4 — Documento vivo (trascrizione + estrazione)

- Job asincroni: Deepgram trascrive, OpenAI popola le tre zone (Contesto, Voci con ambiente/quantità/unità/note, Attività collegabili alle voci). Merge non distruttivo: le righe toccate a mano non si sovrascrivono. Voci escluse, misure sull'ambiente, nota "PDF / interna", spostamento tra zone, campi del Contesto compilabili con un tap.
- **Finito quando**: parlo un vocale e dopo poco vedo il documento aggiornato, correggo e riordino righe, parlo un secondo vocale e le mie modifiche restano (aha moment)

## Tappa 5 — Chiusura: listino e preventivo

- Avviso delle voci non prezzabili finché un'attività le blocca; prezzi proposti dal listino, ordine, IVA, sconto, condizioni; voci escluse fuori dal totale.
- **Finito quando**: chiudo il sopralluogo e arrivo a un preventivo completo con totali corretti

## Tappa 6 — Export e invio

- PDF con ambienti, totale e sezione "non compreso"; invio mail con conferma esplicita e tracciamento apertura (best effort); promemoria delle attività.
- **Finito quando**: il cliente di prova riceve il preventivo in PDF e vedo se l'ha aperto

## Tappa 7 — Billing

- Stripe Checkout flat + webhook.
- **Finito quando**: un cliente può pagare e lo stato si riflette nell'app

## Esplicitamente rimandato

- Foto del sopralluogo (decisione 2026-12-01): da aggiungere dopo la tappa 3, con lo stesso schema dei vocali (bucket privato, coda offline, RLS)
- App nativa (Capacitor): solo se la PWA mostra limiti (es. sincronizzazione offline in background su iOS)
- Team, inviti e ruoli (utente singolo per ora)
- Admin/back-office, API pubblica, analytics
- Billing a consumo
- Invio via WhatsApp

## Da chiudere prima del lancio

- SMTP personalizzato (es. Resend con un dominio proprio): sblocca template email, conferma email, "password dimenticata" e il tracciamento apertura dei preventivi
- Pagina "password dimenticata" e conferma email attiva
- Informativa privacy per il tracciamento apertura
- Eseguire il test `supabase/tests/rls_profiles.sql` (e quelli delle nuove tabelle) prima di ogni rilascio
