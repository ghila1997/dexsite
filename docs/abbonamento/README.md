# Modulo: Abbonamento (Billing)

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.
>
> **Stato (2026-12-09)**: pubblicato ma spento (su Vercel mancano le chiavi di Stripe, vedi Interruttore). Provato a mano in locale con la sandbox di Stripe: checkout, webhook, passaggio all'annuale e disdetta dal portale, abbonamento durante la prova.

## Responsabilità

Abbonamento a piano unico con Stripe: 35 € al mese oppure 350 € all'anno, IVA inclusa (stesso prodotto, due prezzi). Prova di 30 giorni senza carta a ogni nuovo account; gli account creati prima dell'abbonamento sono gratuiti. Quando l'abbonamento non è attivo blocca le parti che costano o che portano valore al cliente: elaborazione AI dei vocali, titolo proposto dall'AI e preparazione del PDF da inviare. Leggere, modificare a mano e guardare l'anteprima del preventivo restano sempre possibili.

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
- **Nuovo account**: `handle_new_user` crea anche la riga `billing` con la prova di 30 giorni (default della colonna, migrazione `20261209210000_trial_30_days.sql`; prima erano 14 e chi era già in prova tiene la sua scadenza).
- **Pagina Abbonamento** (`/app/tu/abbonamento`), cambia con lo stato:
  - **In prova**: cerchio con i giorni rimasti, "Sei in prova gratuita · tutto sbloccato fino al …", poi una linea del tempo: Oggi (tutto sbloccato), il giorno da cui il banner avvisa (3 giorni prima, solo se è ancora avanti), la fine prova con cosa succede se ci si abbona e se no. In fondo un solo pulsante, **Scegli il piano**, e "Abbonandoti ora non perdi i giorni di prova".
  - **Prova finita** (o abbonamento terminato, `lapsed` in `Access`): "La prova gratuita è finita" (o "L'abbonamento è terminato"), "Non ti abbiamo addebitato nulla", cosa resta disponibile e cosa è in pausa (con il lucchetto), **Scegli il piano** e "Continua senza abbonamento".
  - **Abbonato** (attivo, disdetto o carta rifiutata): piano e stato, importo, prossimo addebito (o "Attivo fino al"), carta (marca e ultime 4 cifre, letta da Stripe con `loadCurrentPlan`); poi le scorciatoie verso il portale di Stripe, ognuna sulla sua schermata (`flow` nel form → `flow_data`): **"Passa all'annuale"** (o "Passa al mensile" per chi è sull'annuale; solo con l'abbonamento attivo, vedi Cambio di piano), "Ricevute e fatturazione" (portale generale), "Cambia carta" (o "Aggiorna la carta" in evidenza se il pagamento non è riuscito), "Riattiva l'abbonamento" se disdetto; "Cosa comprende"; in fondo "Disdici abbonamento" in rosso. Se Stripe rifiuta una schermata si apre il portale generale. Il portale si apre dopo un giro dal server: appena toccata, la voce (`portal-row.tsx`) mostra «Apro la pagina di Stripe…» con la rotellina e si blocca, così non sembra ferma e non parte due volte; tornando indietro si sblocca.
  - **Gratuito**: "Questo account non paga l'abbonamento".
- **Abbonarsi**: **Scegli il piano** (`/app/tu/abbonamento/piano`, solo in prova o a prova finita; gli altri tornano alla pagina Abbonamento): titolo "Il preventivo parte dal cantiere", tre vantaggi, i due piani **affiancati** (`PlanPicker`) con l'annuale già scelto, l'etichetta del risparmio ("−17%", `annualSaving`) e quanto fa al mese ("29,17 € al mese"); sotto il riepilogo "Oggi paghi 0 € · Primo addebito 350 € il 22 dicembre" (in prova) o "Oggi paghi 35 € · Poi si rinnova ogni mese"; il pulsante dice "Continua con l'annuale/il mensile". Importi letti da Stripe; se non risponde le caselle mostrano "—". → `POST /api/billing/checkout` con `interval=month|year` (qualunque altro valore vale il mensile; `toInterval`/`priceIdFor` in `lib/stripe.ts`) crea il cliente Stripe se manca e apre Stripe Checkout (in italiano, chiede indirizzo e partita IVA; annullando si torna a Scegli il piano). Chi si abbona durante la prova non perde i giorni rimasti: il Checkout parte con `trial_end` alla fine della prova ("13 giorni gratis, poi 35 €…") e l'abbonamento è `trialing` fino al primo addebito; se alla fine mancano meno di 49 ore (Stripe ne vuole almeno 48) si addebita subito. Al ritorno la pagina mostra "Attivazione in corso…" e si ricarica da sola finché il webhook non ha aggiornato la riga.
- **Cambio di piano** (mensile ↔ annuale) **a fine periodo**, non dal portale: il periodo già pagato si finisce e alla data del prossimo addebito parte il piano nuovo a prezzo pieno (350 € tondi, nessun conto a giorni). La riga apre una conferma con data e prezzo («Dal 22 dicembre paghi 350 € all'anno invece di 420 €: due mesi gratis»); il form va a `POST /api/billing/switch` con `action=schedule`, che crea (o riusa) la *subscription schedule* dell'abbonamento con due fasi (`switchPhases` in `modules/abbonamento/switch.ts`: il prezzo di adesso fino a fine periodo, poi un giro del prezzo nuovo, `proration_behavior: none`, `end_behavior: release`). Il piano di destinazione lo decide il server (l'altro rispetto a quello di adesso). Con il cambio prenotato la pagina scrive «Dal … : annuale, 350 € all'anno» e la riga diventa «Passi all'annuale dal …», che apre «Annulla il cambio» (`action=undo` → release della schedule: l'abbonamento resta com'è). Il cambio prenotato si legge da Stripe (`pendingSwitchOf` in `loadCurrentPlan`), non si salva nel database; quando parte, il webhook `customer.subscription.updated` aggiorna la riga `billing` come sempre. Si può anche durante la prova gratuita di Stripe (`trialing`): la prima fase tiene i giorni gratis (`trial_end` = fine periodo), così non parte nessun addebito prima, e alla fine della prova arriva direttamente l'annuale; la conferma dice «Finisci la prova gratuita». Disdetto o con la carta rifiutata → «Il piano si può cambiare solo con l'abbonamento attivo».
- **Gestire o disdire**: le scorciatoie della pagina → `POST /api/billing/portal` (con `flow` = `plan`, `card`, `cancel` o niente) aprono il portale clienti di Stripe sulla schermata giusta (`toPortalFlow` in `lib/stripe.ts`).
- **Webhook** `POST /api/stripe/webhook`: verifica la firma, ignora gli eventi già visti, per ogni evento rilegge l'abbonamento da Stripe (così l'ordine di arrivo non conta) e salva lo stato. L'evento si segna come gestito solo dopo il salvataggio, così un errore fa ritentare Stripe. Logica in `modules/abbonamento/webhook.ts`, salvataggio in `server.ts`.
- **Dove si vede**: riquadro "Abbonamento" in Impostazioni con lo stato; la pagina Abbonamento; nell'invio del preventivo un avviso con il link "Abbonati"; e il **banner** in cima a Home, Attività, Clienti e Listino (`TrialBanner`, `bannerOf` in `access.ts`): in prova "Prova gratuita · 13 giorni" con una barretta e "Abbonati" (porta alla pagina Abbonamento); negli ultimi 3 giorni diventa d'avviso, con l'orologio, "La prova finisce tra 2 giorni / domani / oggi · Poi AI e invio dei PDF si fermano" e porta dritto a Scegli il piano; a prova finita "La prova è finita" (o "Abbonamento terminato") con "Scegli il piano"; con la carta rifiutata "Pagamento non riuscito" con "Aggiorna". Con l'abbonamento attivo o l'account gratuito non c'è.
- **Configurazione** (variabili d'ambiente, mai nel repo): `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID` (mensile), `STRIPE_PRICE_ID_ANNUAL` (annuale), `SUPABASE_SERVICE_ROLE_KEY`. **Interruttore**: finché manca `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID` o `STRIPE_PRICE_ID_ANNUAL` l'abbonamento è spento: tutti risultano «Gratuito» e nessuno viene bloccato (`billingOn` e `withSwitch` in `access.ts`), perché non si può chiedere di pagare a chi non ha modo di farlo. Con le chiavi messe si accende da solo e vale lo stato vero (prova, scaduto…). Il webhook senza chiavi risponde 503.

## Come si prova

Test automatici: `lib/stripe.test.ts` (cadenza, scelta del prezzo, risparmio), `access.test.ts` (anche il banner), `webhook.test.ts`, `app/api/stripe/webhook/route.test.ts`, più il caso 402 in `voice-notes/[id]/process/route.test.ts`. Test di sicurezza della tabella: [supabase/tests/rls_billing.sql](../../supabase/tests/rls_billing.sql) (eseguito il 2026-12-08: `OK`).

Prova a mano (fatta il 2026-12-09 in locale con la sandbox "ARTIGIAN MOD"; in locale il webhook arriva con `stripe listen --events <gli 8 eventi> --forward-to localhost:3000/api/stripe/webhook`):

1. In Stripe crea una sandbox, il prodotto con due prezzi (35 € al mese e 350 € all'anno, IVA inclusa), il webhook verso `https://<dominio>/api/stripe/webhook` con gli eventi `checkout.session.completed`, `customer.subscription.created/updated/deleted/paused/resumed`, `invoice.paid`, `invoice.payment_failed`, e attiva il portale clienti **senza il cambio di piano** (Impostazioni › Portale clienti › Abbonamenti: togli "I clienti possono cambiare piano"), così il piano si cambia solo dall'app, a fine periodo. Metti le cinque variabili su Vercel.
2. Registra un account nuovo: in Home il banner "Prova gratuita · 30 giorni"; in Impostazioni "In prova fino al …".
3. Impostazioni › Abbonamento › Scegli il piano › Mensile (poi prova anche Annuale con un altro account), carta `4242 4242 4242 4242`, data futura, CVC `123`: il Checkout mostra i giorni gratis rimasti; dopo pochi secondi "Attivo, prossimo addebito il …" con il piano sotto.
4. Abbonamento › Disdici abbonamento: si apre la disdetta di Stripe; tornati, "Disdetto" e "Attivo fino al …".

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Abbonamento: 29 € al mese, prova di 14 giorni senza carta, blocco di AI e invio" e "Abbonamento: piano unico, due cadenze" e "Abbonamento: 35 € al mese e 350 € all'anno, IVA inclusa" e "Abbonamento: prova di un mese".

## Trappole note / attenzioni

- **Webhook ripetuti o fuori ordine**: coperti da `stripe_events` e dalla rilettura dell'abbonamento a ogni evento (test in `webhook.test.ts`).
- **Un vecchio abbonamento finito non deve sovrascrivere quello nuovo** dello stesso utente (`saveSnapshot`).
- **La chiave di servizio** scavalca la RLS: si usa solo nelle rotte di billing e nel webhook; `createAdminClient` rifiuta di partire nel browser.
- Con la versione dell'API di Stripe usata (`stripe` 23), la fine del periodo sta sulle righe dell'abbonamento (`items.data[0].current_period_end`) e l'abbonamento di una fattura su `invoice.parent.subscription_details`.
- Il test SQL non entra nella CI: va rilanciato a mano prima di ogni rilascio.
- Stripe non emette fattura elettronica italiana: prima di incassare davvero serve il collegamento allo SDI.
