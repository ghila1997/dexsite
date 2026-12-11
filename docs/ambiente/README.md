# Modulo: Ambiente di prova

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Tiene separate le prove dalla produzione, per il codice e per il database. Ogni lavoro sta su un branch: Vercel gli dà un indirizzo di anteprima, che usa un database Supabase di prova. Agli utenti arriva solo dopo il via, con l'unione in `main`. Nell'app mostra una striscia "PROVA" quando gira sul database di prova. NON copia dati veri nel database di prova e non manda mail a nome Dexsite.

## Interfacce

- **Espone**: `envBadge()` / `currentEnvBadge()` in `apps/web/src/modules/ambiente/app-env.ts` (`"prova"`, `"preview-on-production"` o `null`); il componente `EnvBadge` (`env-badge.tsx`), montato in `src/app/layout.tsx`.
- **Consuma**: `NEXT_PUBLIC_APP_ENV` (vale `prova` solo nelle anteprime) e `NEXT_PUBLIC_VERCEL_ENV` (data da Vercel).

## Come funziona

- **Database di prova**: progetto Supabase `dexsite-prova` (`guiffndizjbvfrplvmiz`, eu-central-1, piano gratuito). Ha tutte le migrazioni di `supabase/migrations/`, con lo schema identico alla produzione (`dexsite`, `qhscrarstkzqqdqprlej`). Il controllo è stato fatto il 2026-12-11 confrontando le impronte md5 di colonne, vincoli, permessi, indici, policy, trigger, funzioni e bucket. Il database è vuoto e i dati di prova li crea chi prova.
- **Variabili su Vercel**:

  | Variabile | Production | Preview |
  |---|---|---|
  | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | database vero | database di prova |
  | `NEXT_PUBLIC_APP_ENV` | — | `prova` |
  | `SUPPORT_EMAIL` | sì | sì |
  | OpenAI, Deepgram | sì | sì |
  | Mail (Resend), chiave di servizio, Stripe, Fatture in Cloud, Google Maps | sì | — |

  Nelle anteprime quindi non partono mail dei Pareri, l'abbonamento resta spento e i suggerimenti di indirizzo non funzionano.
- **Accesso nel database di prova**: Site URL `https://cantiere-git-ambiente-di-prova-riccardo-s-projects24.vercel.app`, indirizzi di ritorno `https://dexsite-*-riccardo-s-projects24.vercel.app/**` (copre tutte le anteprime; il progetto Vercel si chiama `dexsite` dal 2026-12-11) e `https://cantiere-*-riccardo-s-projects24.vercel.app/**` per le anteprime fatte prima. Le mail di conferma partono dal servizio standard di Supabase: poche all'ora e solo agli indirizzi dei membri dell'account Supabase.
- **Striscia**: `PROVA` piccola in alto al centro quando `NEXT_PUBLIC_APP_ENV=prova`. Se un'anteprima non ha la variabile (cioè punterebbe al database vero) compare la striscia più grande "ANTEPRIMA SUI DATI VERI". In produzione non compare niente. Colori `--warn` su `--bg` del tema, non intercetta i tocchi.
- **Flusso di lavoro**: in [CLAUDE.md](../../CLAUDE.md). Commit e push sul branch prima dello STOP 2. Migrazioni prima sul database di prova, in produzione solo dopo il via. Unione in `main` dopo il via.

## Come si prova

1. Apri l'indirizzo dell'anteprima del branch, dopo l'accesso a Vercel: in alto compare "PROVA".
2. Registrati: la mail di conferma arriva da Supabase e il link riporta all'anteprima.
3. Crea un sopralluogo con un vocale: si trascrive e si divide in voci, ma nell'app vera non c'è.
4. Test automatici: `app-env.test.ts`.

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md), voce "Ambiente di prova: secondo progetto Supabase gratuito e anteprime di Vercel".

## Trappole note / attenzioni

- **Pausa per inattività.** Il progetto gratuito di prova va in pausa dopo 7 giorni senza uso. Si riattiva dal pannello di Supabase (o con `restore_project`).
- **Schema da tenere allineato.** Ogni migrazione va applicata a tutti e due i database, prima a quello di prova. Dopo, va ripetuto il confronto delle impronte. Lo storico delle migrazioni della produzione ha date diverse dai file del repo e una voce in più (`first_run_guide_grants`), ma lo schema è lo stesso: per il confronto vale lo schema, non lo storico.
- **Variabili lette alla build.** Le `NEXT_PUBLIC_*` si fissano al momento della build: dopo averle cambiate su Vercel bisogna rifare il deploy.
- **CLI di Vercel 54.** Per aggiungere una variabile a tutte le anteprime serve il branch vuoto: `vercel env add NOME preview "" --value X --yes`.
- **Anteprime protette.** Sul telefono serve l'accesso a Vercel.
