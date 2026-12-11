# Modulo: Auth

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Registrazione, conferma dell'email, accesso, password dimenticata e uscita con **email e password** (Supabase Auth), sessione nei cookie e protezione delle pagine. Pagine di privacy e condizioni d'uso. NON fa: login social, ruoli, inviti, team, chiusura dell'account dall'app. Un account è un'attività.

## Interfacce

- **Espone**:
  - pagine `/login` (Accedi), `/registrati`, `/password-dimenticata`, `/nuova-password` (serve la sessione arrivata dal link), `/privacy`, `/condizioni`; `/` porta ad Accedi o nell'app;
  - `/auth/callback`: arrivo dai link delle email;
  - `decideRedirect(pathname, isAuthenticated)` in `src/modules/auth/access.ts`; `decideCallback`, `afterExchange`, `noticeFor` in `callback.ts`;
  - client Supabase in `src/lib/supabase/` (`browser.ts`, `server.ts`, `session.ts`).
- **Consuma**: Supabase Auth; il modulo Tenancy per il profilo (il trigger `handle_new_user` riceve i dati della registrazione).

## Come funziona

- `src/proxy.ts` (Next 16, ex middleware) gira su ogni richiesta tranne api, file statici, icone e manifest: rinnova i cookie di sessione e applica `decideRedirect` con `getClaims()` (controllo ottimistico): `/app/…` e `/nuova-password` senza sessione vanno a `/login`; `/`, `/login`, `/registrati`, `/password-dimenticata` con sessione vanno a `/app`; `/` senza sessione va a `/login`.
- Le pagine protette non si fidano del proxy: verificano l'utente lato server con `sessionUser()` (`getClaims()`, firma ES256 controllata con la chiave pubblica). Gli endpoint API usano `getUser()`.
- **Accedi** (`login-form.tsx`): scritta dexsite (con il logo come d) e frase in alto, riquadro in basso con titolo **Bentornato** se da quel telefono si è già entrati nell'app (`returning.tsx`: `ReturningMark` nel layout dell'app segna `dexsite:returning` nel telefono), altrimenti **Accedi**, con "Password dimenticata?", sotto "Nuovo su Dexsite?" e **Crea un account**. Se l'email non è confermata compare **Rimanda l'email di conferma**.
- **Registrati** (`signup-form.tsx`): segno piccolo e titolo "Benvenuto in Dexsite", poi nome e cognome affiancati (obbligatori), nome dell'impresa (obbligatorio), telefono (facoltativo), email, password con l'occhio (niente "ripeti password") e spunta obbligatoria per privacy e condizioni. Validazione in `schema.ts` (`signupSchema`, `signupError`, messaggi in italiano). I dati vanno nei metadati dell'utente (`first_name`, `last_name`, `business_name`, `phone`, `terms_accepted`): il trigger `handle_new_user` li copia in `profiles` (`first_name`, `last_name`, `business_name`, `phone`, `terms_accepted_at`; migrazione `signup_full_name`). Con "Confirm email" attivo compare "Controlla la posta" con **Rimanda l'email**; un'email già registrata dà "Esiste già un account".
- **Link delle email** (`/auth/callback`, `callback.ts`): `signUp`, `resend` e `resetPasswordForEmail` passano `emailRedirectTo`/`redirectTo` = `<sito>/auth/callback` (con `?next=/nuova-password` per la password). Il callback:
  - con `?code=` lo scambia con la sessione (`exchangeCodeForSession`) e va a `next` (solo percorsi interni, altrimenti `/app`);
  - se lo scambio fallisce (link aperto su un altro telefono o browser, che non ha il verificatore PKCE) l'email è comunque confermata: va a `/login?avviso=confermata`; per la password a `/password-dimenticata?avviso=altro-dispositivo`;
  - se il link è già usato o scaduto (`error_code=otp_expired`) va a `/login?avviso=link-scaduto` con il pulsante per rimandare l'email. Lo stesso avviso compare se l'errore arriva dopo il `#`.
  - L'indirizzo del sito per i rimandi viene da `x-forwarded-host`/`host` della richiesta.
- **Password dimenticata** → email con link → `/nuova-password` (con la sessione del link) → `updateUser({ password })` → `/app`.
- Errori di Supabase in italiano in `messages.ts`, mai testo tecnico.
- Stile delle pagine d'ingresso in `globals.css` (sezione "Pagine d'ingresso"): colori del tema predefinito (Grafite + menta).

## Configurazione di Supabase (Authentication › URL Configuration)

- **Site URL**: `https://cantiere-fawn.vercel.app`.
- **Redirect URLs**: `https://cantiere-fawn.vercel.app/**` e, per le prove in locale, `http://localhost:3200/**`. Un indirizzo non in lista fa tornare il link al Site URL.
- "Confirm email" attivo (Sign In / Providers › Email).
- **Modelli delle email** in italiano con il marchio, in `supabase/templates/` (incollati in Authentication › Emails › Templates), con l'oggetto:
  - Confirm signup (`confirmation.html`): "Conferma la tua email per Dexsite";
  - Reset password (`recovery.html`): "Scegli una nuova password per Dexsite";
  - Change email address (`email_change.html`): "Conferma il nuovo indirizzo per Dexsite" (l'app oggi non cambia l'email, è pronto per quando servirà);
  - Password changed, tra le notifiche di sicurezza (`password_changed_notification.html`): "La password di Dexsite è stata cambiata", da attivare.
  Fondo Grafite come l'app (fondo `#0f1011`, riquadro `#1d1f21`, testo chiaro, link menta), dichiarato scuro (`color-scheme: dark`). Saluto con il nome (`.Data.first_name`) se c'è, altrimenti "Ciao,"; pulsante menta, indirizzo da copiare sotto, cosa fare se non si è stati noi, contatto info@dexsite.it. Solo stili in linea e tabelle, perché i programmi di posta ignorano il resto.
- **SMTP proprio** (Authentication › Emails › SMTP Settings): le email di conferma e password partono da Resend, mittente `Dexsite <noreply@mail.dexsite.it>`, host `smtp.resend.com` porta 465, utente `resend`, password = chiave Resend `Supabase auth` (solo invio, solo dominio `mail.dexsite.it`).

## Come si prova

1. Apri `/registrati` dal telefono, compila (impresa, email vera, password), spunta privacy: compare "Controlla la posta".
2. Apri il link dell'email **sullo stesso telefono**: entri nell'app; in Impostazioni › Dati dell'impresa trovi nome e telefono.
3. Apri di nuovo lo stesso link: "Il link è già stato usato o è scaduto…" con "Rimanda l'email di conferma".
4. "Esci", poi "Password dimenticata?": arriva il link, si apre "Nuova password", salvi ed entri.
5. Accesso con password sbagliata: "Email o password non corrette."

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Auth: email e password al posto del codice OTP" e "Registrazione completa, conferma email con callback e password dimenticata".

## Trappole note / attenzioni

- Il proxy è solo ottimistico: ogni pagina o endpoint che mostra dati deve verificare l'utente lato server.
- Il link si usa una volta sola: i controlli antivirus della posta a volte lo aprono prima dell'utente. In quel caso l'email è confermata e l'utente vede l'avviso "già usato": accede con la sua password.
- Lo scambio del codice funziona solo nel browser dove è partita la richiesta: sull'iPhone la PWA installata e Safari sono due browser diversi. Per la conferma non è un problema (l'email resta confermata), per la nuova password sì (va richiesta di nuovo dal browser giusto).
- I modelli delle email stanno in `supabase/templates/` ma Supabase non li legge da lì: vanno incollati a mano nel pannello (Authentication › Emails › Templates). Chi cambia un file lo reincolla. Il logo nelle email è l'icona dell'app su `https://cantiere-fawn.vercel.app/icon`: se cambia l'indirizzo del sito va cambiato nei modelli.
- Privacy e condizioni sono complete (titolare Riccardo Ghilardotti, contatto info@dexsite.it, chiusura dell'account su richiesta via mail entro 30 giorni, avviso di versione di prova) ma non ancora verificate da un professionista. La casella info@dexsite.it va creata prima di pubblicarle.
- `NEXT_PUBLIC_*` viene incorporato al momento della build.
- Test: `access.test.ts`, `callback.test.ts`, `schema.test.ts`, `messages.test.ts`. Il trigger si prova in SQL dentro una transazione annullata. Il flusso con le email vere è coperto solo dalla prova manuale.
