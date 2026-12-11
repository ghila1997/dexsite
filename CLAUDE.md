# CLAUDE.md — Dexsite

> Questo file definisce come è organizzato il progetto e come ci si lavora.
> Va riletto all'inizio di ogni sessione e rispettato sempre.

## Il progetto

App per artigiani (imbianchini, ristrutturatori, ecc.): durante il sopralluogo in cantiere l'artigiano manda più vocali uno dopo l'altro; dopo ogni vocale l'app trascrive e divide il parlato in voci modificabili. A sopralluogo chiuso genera un report per il cliente, le attività (es. richiamare, confermare il colore) e una bozza di preventivo da completare con i prezzi, esportare in PDF e inviare. Scala: micro-SaaS (1 persona).
Stack: Next.js (PWA, mobile-first) + Supabase (auth, DB Postgres, storage, RLS) + Deepgram (speech-to-text italiano) + OpenAI (estrazione voci/task in JSON strutturato). App negli store (Android e iPhone) con Capacitor in programma, vedi tappa 9 della ROADMAP.
Indice completo in [PROJECT.md](PROJECT.md).

## Struttura

- `apps/web/` — Next.js PWA (UI + API route)
- `supabase/` — migrazioni SQL, policy RLS, edge function
- `docs/` — README di modulo (scritti a fine costruzione di ogni modulo)
- `notes/` — idee non ancora decise
- `PROJECT.md`, `ROADMAP.md`, `DECISIONS.md` — governo del progetto

## Flusso di lavoro sui moduli

Ogni modulo si costruisce con la skill `saas-module-builder` seguendo questo
ciclo. **I due stop dell'utente sono obbligatori e non si saltano mai:**

1. Design dettagliato del modulo **in chat** (interfacce, entità, decisioni,
   trappole da testare) — nessun file viene scritto in questa fase
2. 🛑 **STOP 1 — l'utente valida il design in chat.** Solo dopo l'ok esplicito
   si procede
3. Codice + test automatici (versione minima end-to-end prima, poi il resto),
   su un branch dedicato. Le migrazioni si applicano prima al database di
   prova (`dexsite-prova`), mai alla produzione in questa fase
4. Gate di qualità con la skill `validation-pipeline`
5. 🛑 **STOP 2 — l'utente testa a mano che funzioni**, sull'indirizzo di
   anteprima del branch (database di prova, striscia PROVA): commit e push
   sul branch, poi istruzioni semplici e concrete su come provare.
   **Niente su `main` né sul database vero prima del suo via libera**
6. Dopo il via: migrazioni sul database vero e confronto dello schema con
   quello di prova, poi unione nel main (feature flag se non pronto per gli
   utenti). Dettagli in [docs/ambiente](docs/ambiente/README.md)
7. Documentazione scritta/aggiornata: README del modulo (fotografa com'è
   venuto davvero), DECISIONS.md se ci sono state decisioni, ROADMAP.md e
   tabella in PROJECT.md aggiornate

## Regole di documentazione

- I documenti di stato (PROJECT.md, ROADMAP.md, README dei moduli) descrivono
  **lo stato attuale**, al presente. Si aggiornano nello stesso passaggio del
  codice, mai "dopo".
- `DECISIONS.md` è **append-only**: mai modificare o cancellare voci esistenti;
  una decisione superata si sostituisce con una nuova voce che la linka.
- Ogni informazione vive in un punto solo; altrove si linka.
- Idee non ancora decise → `notes/`, mai nei documenti di stato.
- Prima di toccare il codice di un modulo esistente, leggere il suo README.
- Se docs e codice si contraddicono: non scegliere in silenzio chi ha ragione,
  portare la discrepanza all'utente.

## Cambiamenti alla mappa del progetto

Nuovi moduli, fusioni, revisioni della roadmap o delle decisioni strutturali
passano dalla skill `saas-architect`, non si improvvisano dentro un ciclo di
costruzione.

## Regole specifiche del progetto

- Lingua: UI, testi, prompt AI e documentazione in italiano. Codice e nomi di tabelle/funzioni in inglese.
- Ogni tabella ha `owner_id` e policy RLS attive: mai accedere ai dati senza RLS, mai usare la service key lato client.
- Trascrizione e LLM girano sempre in job asincroni con stato visibile all'utente (`in coda / in corso / pronto / errore`). Mai bloccare la UI sul provider.
- Provider (Deepgram, OpenAI) dietro un'interfaccia sottile: cambiarli non deve toccare i moduli di dominio.
- L'output dell'LLM è JSON validato con schema; ogni voce estratta resta modificabile dall'utente e conserva il riferimento al vocale/trascrizione di origine.
- Mai inviare nulla al cliente senza conferma esplicita dell'artigiano.
- Mobile-first: ogni schermata si testa a larghezza telefono. Registrazione audio da validare su iOS Safari (punto fragile della PWA).
- Chiavi API solo in variabili d'ambiente, mai nel repo.
- Comandi (test, lint, deploy): da compilare alla tappa 1.
