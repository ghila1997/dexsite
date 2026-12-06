# Modulo: Auth

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Registrazione, accesso e uscita con **email e password** (Supabase Auth), sessione nei cookie e protezione delle pagine. NON fa: password dimenticata, conferma email gestita da noi, login social, ruoli, inviti, team. Un account è un'attività.

## Interfacce

- **Espone**: pagine `/login` (accesso e registrazione nello stesso form) e `/app` (protetta); `decideRedirect(pathname, isAuthenticated)` in `src/modules/auth/access.ts`; client Supabase in `src/lib/supabase/` (`browser.ts`, `server.ts`, `session.ts`).
- **Consuma**: Supabase Auth; il modulo Tenancy per il profilo.

## Come funziona

- `src/proxy.ts` (Next 16, ex middleware) gira su ogni richiesta tranne api, file statici, icone e manifest: rinnova i cookie di sessione e applica il redirect con `getClaims()` (controllo ottimistico, senza chiamate di rete): `/app` senza sessione va a `/login`, `/login` con sessione va a `/app`.
- Le pagine protette non si fidano del proxy: verificano l'utente lato server con `sessionUser()` (`src/lib/supabase/server.ts`), che usa `getClaims()`: la firma del token (ES256) si controlla con la chiave pubblica di Supabase, senza una chiamata in più. Se manca, rimandano a `/login`. Gli endpoint API (`/api/voice-notes/…`) usano ancora `getUser()`.
- `login-form.tsx`: stesso form per accesso (`signInWithPassword`) e registrazione (`signUp`). Se Supabase ha "Confirm email" attivo, `signUp` non restituisce sessione e l'app mostra "controlla la tua email".
- Validazione con zod (`schema.ts`: email normalizzata in minuscolo, password di almeno 8 caratteri). Gli errori di Supabase diventano messaggi in italiano in `messages.ts`, mai testo tecnico.
- Pagine dinamiche dentro `Suspense` perché il progetto usa Cache Components.

## Come si prova

1. Apri https://cantiere-fawn.vercel.app/login, "Registrati", email e password di 8+ caratteri: arrivi su `/app`.
2. "Esci", poi apri `/app` direttamente: torni a `/login`.
3. Accedi di nuovo; con password sbagliata compare "Email o password non corrette."
4. Da telefono nella PWA installata: accedi, chiudi, riapri: resti dentro.
5. Per entrare subito dopo la registrazione, su Supabase (Authentication, Sign In / Providers, Email) deve essere spento "Confirm email".

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Auth: email e password al posto del codice OTP" (sostituisce la scelta del magic link).

## Trappole note / attenzioni

- Il proxy è solo ottimistico: ogni pagina o endpoint che mostra dati deve verificare l'utente lato server (`sessionUser()` nelle pagine, `getUser()` negli endpoint). Da rispettare nei moduli futuri. Con `getClaims()` una sessione chiusa da un altro dispositivo vale fino alla scadenza del token (1 ora): è lo stesso controllo che fa già il database con RLS.
- `NEXT_PUBLIC_*` viene incorporato nel codice **al momento della build**: una build con valori finti produce un'app che parla con un Supabase finto.
- Il servizio email predefinito di Supabase manda poche email all'ora e non permette di cambiare i template senza un SMTP personalizzato.
- **Mancano** (da fare prima del lancio): "password dimenticata" e conferma email, entrambe dipendono da un SMTP tuo.
- Test: `access.test.ts` (redirect), `schema.test.ts` (validazione), `messages.test.ts` (errori). Il flusso reale con Supabase è coperto solo dalla prova manuale.
