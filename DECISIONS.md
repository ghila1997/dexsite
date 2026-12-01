# Decisioni architetturali

> Log append-only: le voci non si modificano né si cancellano. Se una decisione
> viene superata, si aggiunge una nuova voce che la sostituisce e la linka.

---

## 2026-12-01 — Tenancy: shared schema con owner_id + RLS

**Contesto**: utente target è l'artigiano singolo; un account = un'attività.

**Decisione**: tabelle condivise con `owner_id` e policy RLS di Supabase.

**Alternative considerate**: schema per tenant — eccessivo per un micro-SaaS.

**Conseguenze**: semplice ora; se arrivano i team si aggiunge una tabella organizzazioni.

---

## 2026-12-01 — Auth: Supabase Auth con email e magic link

**Contesto**: l'artigiano usa l'app in cantiere dal telefono.

**Decisione**: Supabase Auth, email/magic link, niente password obbligatoria.

**Alternative considerate**: email+password — attrito in cantiere.

**Conseguenze**: dipendenza dalla consegna email; ruoli non necessari ora.

---

## 2026-12-01 — Billing: abbonamento flat via Stripe Checkout

**Contesto**: prezzo previsto flat mensile.

**Decisione**: Stripe Checkout + webhook; il modulo espone solo "abbonamento attivo sì/no". Costruito per ultimo.

**Alternative considerate**: a consumo (per sopralluogo/minuti) — rispecchia il costo AI ma billing più complesso; da rivalutare se i costi AI pesano.

**Conseguenze**: nessun gating per feature, solo attivo/non attivo.

---

## 2026-12-01 — Piattaforma: PWA ora, nativa (Capacitor) eventualmente dopo

**Contesto**: uso da telefono in cantiere; si vuole partire veloci.

**Decisione**: PWA Next.js mobile-first; logica nel backend (Supabase) così il frontend è un guscio sostituibile. Prototipo UI come artifact opzionale prima della PWA vera.

**Alternative considerate**: app nativa da subito — più lavoro, store.

**Conseguenze**: rischio registrazione audio su iOS Safari, da validare nella tappa 3.

---

## 2026-12-01 — Stack e provider AI: Next.js + Supabase, Deepgram, OpenAI

**Contesto**: serve trascrizione italiana e estrazione strutturata dal parlato.

**Decisione**: Next.js + Supabase; Deepgram per speech-to-text; OpenAI per estrarre voci e task in JSON validato. Provider dietro interfaccia sottile e job asincroni.

**Alternative considerate**: altri provider STT/LLM — da riguardare in corso d'opera.

**Conseguenze**: costo per minuto audio e per chiamata LLM da monitorare; cambio provider isolato.

---

## 2026-12-01 — Hosting Vercel, CI GitHub Actions, progetto Supabase dedicato

**Contesto**: tappa 1, serviva un deploy semplice per un micro-SaaS.

**Decisione**: Next.js su Vercel con deploy da GitHub (Root Directory `apps/web`); CI su GitHub Actions (lint, typecheck, test, build, controllo anti-segreti sul bundle); progetto Supabase nuovo `cantiere` in eu-central-1, separato dagli altri progetti.

**Alternative considerate**: riusare un progetto Supabase esistente — dati mescolati tra app.

**Conseguenze**: piano free con limite di 2 progetti Supabase attivi; le anteprime Vercel richiedono login (si prova su produzione).

---

## 2026-12-01 — Auth: email e password al posto del codice OTP

**Contesto**: si era scelto il magic link, poi il codice a 6 cifre via email (il link su iPhone si apre in Safari e non nella PWA installata). Supabase non permette di modificare i template email senza un SMTP personalizzato, quindi il codice non è realizzabile subito.

**Decisione**: accesso e registrazione con email e password (Supabase Auth). Sostituisce la voce "Auth: Supabase Auth con email e magic link". Il codice OTP si può rivalutare quando ci sarà un SMTP.

**Alternative considerate**: magic link (non regge nella PWA su iPhone); codice OTP (serve SMTP); login con Google (configurazione su Google Cloud).

**Conseguenze**: nessun servizio email necessario per provare. Mancano "password dimenticata" e conferma email, che richiedono un SMTP: da fare prima del lancio (vedi ROADMAP).

---

## 2026-12-01 — Tenancy: convenzione per le tabelle e permessi ridotti

**Contesto**: la tabella `profiles` ha mostrato che Supabase concede permessi larghi (anche `TRUNCATE`) ad `anon` e `authenticated`, che la RLS non filtra.

**Decisione**: ogni tabella con dati cliente ha `owner_id` con default `auth.uid()`, RLS attiva, policy sulle proprie righe e `revoke` dei permessi non necessari. Ogni tabella ha un test anti-leak in `supabase/tests/`. Dettagli in [docs/tenancy/README.md](docs/tenancy/README.md).

**Alternative considerate**: affidarsi alla sola RLS — una seconda barriera costa una riga di SQL.

**Conseguenze**: ogni migrazione futura segue questa convenzione; il test SQL va lanciato a mano (non è in CI).
