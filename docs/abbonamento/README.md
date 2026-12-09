# Modulo: Abbonamento (Billing)

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.
>
> **Stato (2026-12-09)**: pubblicato ma spento (su Vercel mancano le chiavi di Stripe, vedi Interruttore). Provato a mano in locale con la sandbox di Stripe: checkout, webhook, passaggio all'annuale e disdetta dal portale, abbonamento durante la prova.

## Responsabilità

Abbonamento a piano unico con Stripe: 35 € al mese oppure 350 € all'anno, IVA inclusa (stesso prodotto, due prezzi). Prova di 14 giorni senza carta a ogni nuovo account; gli account creati prima dell'abbonamento sono gratuiti. Quando l'abbonamento non è attivo blocca le parti che costano o che portano valore al cliente: elaborazione AI dei vocali, titolo proposto dall'AI e preparazione del PDF da inviare. Leggere, modificare a mano e guardare l'anteprima del preventivo restano sempre possibili.

NON fa: fattura elettronica allo SDI (vedi [notes/prima-dei-pagamenti-veri.md](../../notes/prima-dei-pagamenti-veri.md)), piani con funzioni diverse, sconti, prezzi a consumo, pagamento con bonifico.

## Interfacce

- **Espone**:
  - `accessOf(row, now)` e `loadAccess(supabase)` (`apps/web/src/modules/abbonamento/access.ts`, `server.ts`): lo stato dell'accesso (`free`, `trial`, `active`, `ending`, `past_due`, `expired`) con `active` sì/no e la data fino a cui vale. **Ogni blocco passa da qui**, mai controlli sparsi sullo stato di Stripe.
  - `statusText(access)` e `trialDaysLeft(access, now)`: i testi in italiano ("In prova fino al …", "Attivo, prossimo addebito il …", "Disdetto, attivo fino al …"); l'anno compare solo se non è quello in corso.
  - `trialEndForCheckout(access, now)`: la fine della prova da passare a Stripe Checkout, o null se si addebita subito.
  - `NOT_ACTIVE_NOTE`: il messaggio messo sul vocale quando l'elaborazione è bloccata.
  - Le rotte bloccate rispondono **402**: `POST /api/voice-notes/[id]/process`, `POST /api/inspections/[id]/title`, `POST /api/quotes/[id]/pdf` (il `GET` dell'anteprima resta libero).
- **Consuma**: Stripe (Checkout, Customer Portal, webhook), Supabase con la chiave di servizio solo sul server (`lib/supabase/admin.ts`), il trigger `handle_new_user` di [Tenancy](../tenancy/README.md).

## Come funziona

- **Dati**: tabella `billing`, una riga per utente (`owner_id` chiave primaria): `trial_ends_at`, `free`, id cliente e abbonamento Stripe, `status`, disdetta (`cancel_at_period_end`, `cancel_at`), `current_period_end`. L'utente la può solo leggere; la scrive solo il webhook con la chiave di servizio. La tabella `stripe_events` tiene gli eventi già gestiti (nessuno la può leggere). Migrazione `supabase/migrations/20261208170000_billing.sql`.
- **Nuovo account**: `handle_new_user` crea anche la riga `billing` con la prova di 14 giorni.
- **Abbonarsi**: Profilo › Abbonamento › **Mensile** o **Annuale** (due bottoni con importi letti da Stripe e, per l'annuale, la percentuale di risparmio; se Stripe non risponde i bottoni restano senza importi) → `POST /api/billing/checkout` con `interval=month|year` (qualunque altro valore vale il mensile; `toInterval`/`priceIdFor` in `lib/stripe.ts`) crea il cliente Stripe se manca e apre Stripe Checkout (in italiano, chiede indirizzo e partita IVA). Chi si abbona durante la prova non perde i giorni rimasti: il Checkout parte con `trial_end` alla fine della prova ("13 giorni gratis, poi 35 €…") e l'abbonamento è `trialing` fino al primo addebito; se alla fine mancano meno di 49 ore (Stripe ne vuole almeno 48) si addebita subito. Al ritorno la pagina mostra "Attivazione in corso…" e si ricarica da sola finché il webhook non ha aggiornato la riga.
- **Gestire o disdire**: **Gestisci abbonamento** → `POST /api/billing/portal` apre il portale clienti di Stripe (carta, fatture di Stripe, disdetta).
- **Webhook** `POST /api/stripe/webhook`: verifica la firma, ignora gli eventi già visti, per ogni evento rilegge l'abbonamento da Stripe (così l'ordine di arrivo non conta) e salva lo stato. L'evento si segna come gestito solo dopo il salvataggio, così un errore fa ritentare Stripe. Logica in `modules/abbonamento/webhook.ts`, salvataggio in `server.ts`.
- **Dove si vede**: riga "Abbonamento" in Profilo con lo stato; pagina `/app/tu/abbonamento` (per chi paga anche il piano in corso, "Piano annuale · 350 € all'anno IVA inclusa", letto da Stripe con `loadCurrentPlan`); nella Home un avviso se è scaduto, se il pagamento non è riuscito o se mancano 3 giorni o meno alla fine della prova; nell'invio del preventivo un avviso con il link "Abbonati".
- **Configurazione** (variabili d'ambiente, mai nel repo): `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID` (mensile), `STRIPE_PRICE_ID_ANNUAL` (annuale), `SUPABASE_SERVICE_ROLE_KEY`. **Interruttore**: finché manca `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID` o `STRIPE_PRICE_ID_ANNUAL` l'abbonamento è spento: tutti risultano «Gratuito» e nessuno viene bloccato (`billingOn` e `withSwitch` in `access.ts`), perché non si può chiedere di pagare a chi non ha modo di farlo. Con le chiavi messe si accende da solo e vale lo stato vero (prova, scaduto…). Il webhook senza chiavi risponde 503.

## Come si prova

Test automatici: `lib/stripe.test.ts` (cadenza, scelta del prezzo, risparmio), `access.test.ts`, `webhook.test.ts`, `app/api/stripe/webhook/route.test.ts`, più il caso 402 in `voice-notes/[id]/process/route.test.ts`. Test di sicurezza della tabella: [supabase/tests/rls_billing.sql](../../supabase/tests/rls_billing.sql) (eseguito il 2026-12-08: `OK`).

Prova a mano (fatta il 2026-12-09 in locale con la sandbox "ARTIGIAN MOD"; in locale il webhook arriva con `stripe listen --events <gli 8 eventi> --forward-to localhost:3000/api/stripe/webhook`):

1. In Stripe crea una sandbox, il prodotto con due prezzi (35 € al mese e 350 € all'anno, IVA inclusa), il webhook verso `https://<dominio>/api/stripe/webhook` con gli eventi `checkout.session.completed`, `customer.subscription.created/updated/deleted/paused/resumed`, `invoice.paid`, `invoice.payment_failed`, e attiva il portale clienti. Metti le cinque variabili su Vercel.
2. Registra un account nuovo: in Profilo "In prova fino al …".
3. Profilo › Abbonamento › Mensile (poi prova anche Annuale con un altro account), carta `4242 4242 4242 4242`, data futura, CVC `123`: il Checkout mostra i giorni gratis rimasti; dopo pochi secondi "Attivo, prossimo addebito il …" con il piano sotto.
4. Gestisci abbonamento › disdici: "Disdetto, attivo fino al …".

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Abbonamento: 29 € al mese, prova di 14 giorni senza carta, blocco di AI e invio" e "Abbonamento: piano unico, due cadenze" e "Abbonamento: 35 € al mese e 350 € all'anno, IVA inclusa".

## Trappole note / attenzioni

- **Webhook ripetuti o fuori ordine**: coperti da `stripe_events` e dalla rilettura dell'abbonamento a ogni evento (test in `webhook.test.ts`).
- **Un vecchio abbonamento finito non deve sovrascrivere quello nuovo** dello stesso utente (`saveSnapshot`).
- **La chiave di servizio** scavalca la RLS: si usa solo nelle rotte di billing e nel webhook; `createAdminClient` rifiuta di partire nel browser.
- Con la versione dell'API di Stripe usata (`stripe` 23), la fine del periodo sta sulle righe dell'abbonamento (`items.data[0].current_period_end`) e l'abbonamento di una fattura su `invoice.parent.subscription_details`.
- Il test SQL non entra nella CI: va rilanciato a mano prima di ogni rilascio.
- Stripe non emette fattura elettronica italiana: prima di incassare davvero serve il collegamento allo SDI.
