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

---

## 2026-12-01 — Flusso: documento vivo a tre zone al posto di voci + report + preventivo separati

**Contesto**: il flusso aggiornato fa evolvere un solo documento (Contesto, Voci di preventivo, Attività) a ogni vocale; la chiusura è revisione e prezzi.

**Decisione**: nuovo modulo core "Documento sopralluogo"; "Estrazione voci" diventa "Estrazione" e lo alimenta; "Attività" è la terza zona (collegabile a una voce, flag `blocca il prezzo`); "Preventivo" è la fase di chiusura. Il modulo "Report" è assorbito dal PDF del preventivo (nessun documento cliente separato). Roadmap ridotta da 8 a 7 tappe. Aggiorna la mappa moduli e la roadmap definite il 2026-12-01 (voci Stack/Piattaforma), senza sostituirle.

**Alternative considerate**: tenere report e attività generati solo a chiusura — non copre il documento che si aggiorna a ogni vocale.

**Conseguenze**: la tappa 4 è la più rischiosa (merge non distruttivo). Se serve un report cliente separato, si riapre il modulo con una nuova voce.

---

## 2026-12-01 — Merge del documento: ciò che l'utente tocca non si sovrascrive; l'AI non inventa prezzi

**Contesto**: il documento si aggiorna a ogni vocale mentre l'artigiano lo corregge.

**Decisione**: ogni riga ha origine (vocale) e flag "toccata a mano" (modifica o riordino); l'estrazione non modifica mai righe con il flag. I prezzi vengono solo dal listino o dall'utente, mai dall'AI. I numeri sono sempre evidenziati; ogni nota ha l'interruttore "va nel PDF / solo interna".

**Alternative considerate**: rigenerare il documento a ogni vocale — distrugge il lavoro manuale.

**Conseguenze**: servono versione o timestamp per riga e test sulle collisioni tra modifica manuale ed estrazione in corso.

---

## 2026-12-01 — Registrazione offline-first nella PWA

**Contesto**: in cantiere spesso non c'è rete; il flusso richiede di registrare "anche senza rete".

**Decisione**: i vocali si salvano in locale (IndexedDB) e partono alla trascrizione appena c'è connessione. Su iOS la sincronizzazione parte ad app aperta, non in background. Sostituisce l'esclusione di "offline" dalla PWA nella roadmap precedente.

**Alternative considerate**: Capacitor subito per il background sync — più lavoro e store; si rivaluta se la PWA non regge.

**Conseguenze**: rischio di perdita audio locale (storage iOS): da testare nella tappa 3 e mostrare lo stato "da inviare".

---

## 2026-12-01 — Invio preventivo con tracciamento apertura (best effort)

**Contesto**: l'artigiano vuole sapere se il cliente ha aperto il preventivo.

**Decisione**: invio mail da provider transazionale con tracciamento apertura, mostrato come "probabilmente aperta". Mai invio senza conferma esplicita. Richiede SMTP/provider e informativa privacy (in ROADMAP, "Da chiudere prima del lancio"). WhatsApp rimandato.

**Alternative considerate**: nessun tracciamento — meno informazione per l'artigiano; link al PDF tracciato — valutabile in tappa 6.

**Conseguenze**: il tracciamento è inaffidabile (Apple Mail Privacy lo falsa); l'interfaccia non deve promettere certezza.

---

## 2026-12-01 — Tappa 3: chiavi composite, permessi minimi e nessuna cancellazione

**Contesto**: le tabelle clients, sites, inspections, voice_notes sono legate tra loro e a un utente. Una chiave esterna semplice non controlla il proprietario: un utente potrebbe puntare a una riga di un altro.

**Decisione**: tutti i collegamenti usano chiavi composite `(id, owner_id)`. Permessi minimi: `select` e `insert`, `update` solo su colonne specifiche, nessuna cancellazione. Un sopralluogo chiuso non si modifica né riapre e non accetta vocali. Il bucket `audio` è privato con regole solo sulla propria cartella; il tipo del file si salva senza parametri `codecs`. L'id del vocale lo genera il telefono, così i nuovi tentativi di invio non creano duplicati. Foto rimandate a dopo.

**Alternative considerate**: chiavi esterne semplici (permettono di agganciarsi a righe altrui); cancellazione subito (richiede di rimuovere anche i file su Storage).

**Conseguenze**: la cancellazione di clienti, vocali e sopralluoghi va progettata insieme alla pulizia dei file. Il test SQL `supabase/tests/rls_inspections.sql` va lanciato a mano a ogni modifica delle regole. Un vocale rifiutato in modo permanente resta in coda: serve un limite di tentativi.
