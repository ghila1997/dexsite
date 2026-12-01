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

## Tappa 3 — Clienti e sopralluogo

- Anagrafica cliente/cantiere; sessione di sopralluogo con registrazione di più vocali in sequenza e salvataggio audio. Nessuna AI ancora.
- **Sblocca**: la materia prima per l'estrazione. **Non serve ancora**: trascrizione, report, preventivo.
- **Finito quando**: da telefono (anche iOS Safari) registro più vocali in un sopralluogo e li ritrovo salvati

## Tappa 4 — Trascrizione ed estrazione voci

- Job asincroni: Deepgram trascrive, OpenAI divide in voci; UI di controllo e modifica dopo ogni vocale.
- **Finito quando**: parlo un vocale e dopo poco vedo le voci divise, le correggo e restano salvate (aha moment)

## Tappa 5 — Chiusura sopralluogo: report e attività

- Report per il cliente e attività generate dal parlato.
- **Finito quando**: chiudo il sopralluogo e ottengo report + lista task modificabili

## Tappa 6 — Preventivo e listino

- Bozza dalle voci, inserimento prezzi, totali/IVA, versioni; listino personale.
- **Finito quando**: dalla bozza arrivo a un preventivo completo con totali corretti

## Tappa 7 — Export e invio

- PDF (e altri formati), invio al cliente con conferma esplicita.
- **Finito quando**: il cliente di prova riceve report e preventivo in PDF

## Tappa 8 — Billing

- Stripe Checkout flat + webhook.
- **Finito quando**: un cliente può pagare e lo stato si riflette nell'app

## Esplicitamente rimandato

- App nativa (Capacitor): solo se la PWA mostra limiti su registrazione/offline
- Team, inviti e ruoli (utente singolo per ora)
- Admin/back-office, API pubblica, analytics
- Billing a consumo

## Da chiudere prima del lancio

- SMTP personalizzato (es. Resend con un dominio proprio): sblocca template email, conferma email e "password dimenticata"
- Pagina "password dimenticata" e conferma email attiva
- Eseguire il test `supabase/tests/rls_profiles.sql` (e quelli delle nuove tabelle) prima di ogni rilascio
