# Ambiente di prova separato dalla produzione

> Da decidere e preparare prima che l'app abbia utenti veri. Raccolto il 2026-12-08 su richiesta dell'utente.

## Il problema

Oggi ogni modifica va direttamente in produzione: il push su `main` pubblica subito su Vercel, e le migrazioni si applicano al database vero (a volte prima del codice, a volte dopo). Con utenti veri questo vuol dire che un errore, o una migrazione a metà, li tocca subito.

## Cosa vuole l'utente

Ogni modifica si fa su un ramo separato dalla produzione, **anche per il database**, e arriva agli utenti solo quando è provata.

## Come potrebbe funzionare (proposta, da decidere)

- **Codice**: ogni lavoro su un branch suo; Vercel crea da solo un indirizzo di prova per ogni branch (gratis). Si prova lì, sul telefono; solo dopo il via si unisce a `main` e va in produzione.
- **Database**, due strade:
  - **Un secondo progetto Supabase "di prova"** (il piano gratuito ne permette due): le anteprime di Vercel puntano a quello, le migrazioni si applicano lì per prime e in produzione solo dopo il via. Costo zero; lo schema va tenuto allineato con le stesse migrazioni. Proposta di Claude.
  - **Branching di Supabase**: un database temporaneo per ogni branch, creato dalle migrazioni. Più automatico, ma richiede il piano a pagamento (circa 25 $/mese più il consumo di ogni branch).
- **Chiavi**: su Vercel le variabili "Preview" puntano al database di prova, Stripe sandbox, eventuale chiave Google separata; "Production" a quelli veri.
- **Dati di prova**: il database di prova ha account e sopralluoghi finti, mai copie di dati dei clienti veri.

## Da fare quando si decide

- Creare il progetto di prova e applicarci tutte le migrazioni di `supabase/migrations/`.
- Variabili d'ambiente Preview su Vercel (la CLI 54 ha dato errore aggiungendole: farlo dal sito).
- Indirizzi di ritorno delle email di Supabase anche per gli indirizzi di anteprima.
- Aggiornare il flusso di lavoro in CLAUDE.md (oggi: commit su `main` dopo lo STOP 2).
