# Modulo: Fondamenta

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Scheletro del repo, deploy in produzione e CI. Espone una pagina "Dexsite", il manifest PWA con le icone e `GET /api/health`. NON contiene auth, tabelle, AI né service worker offline.

## Interfacce

- **Espone**: `/` (pagina), `/api/health` (`200 {ok:true,supabase:true}`, `503` se Supabase è giù o la config manca), `/manifest.webmanifest`, `/icon`, `/apple-icon`; `getEnv()` in `src/lib/env.ts`.
- **Consuma**: Supabase (`/auth/v1/health`), GitHub Actions, Vercel.

## Come funziona

- Codice in `apps/web/` (Next.js App Router, TypeScript strict). Moduli di dominio in `src/modules/<dominio>/` (vuoto), utilità in `src/lib/`.
- `env.ts` valida con zod `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`; senza errore chiaro l'app non parte.
- `health.ts` chiama Supabase con timeout di 4 s e non lancia mai.
- CI (`.github/workflows/ci.yml`) a ogni push su `main` e a ogni PR: lint, typecheck, test, build, `check:bundle`.
- Deploy: Vercel da GitHub (repo `ghila1997/sopralluogo`, Root Directory `apps/web`). Produzione: https://app.dexsite.it (progetto Vercel `dexsite`; `dexsite.it`, `www.dexsite.it` e il vecchio `cantiere-fawn.vercel.app` rinviano lì con 308, DNS su Aruba). Le funzioni girano a Francoforte (`fra1`, in `apps/web/vercel.json`), accanto al database.
- Supabase: progetto `dexsite` (`qhscrarstkzqqdqprlej`, eu-central-1).

## Come si prova

1. Apri https://app.dexsite.it: vedi "Dexsite".
2. Apri `/api/health`: vedi `{"ok":true,"supabase":true}`.
3. Da telefono "Aggiungi a Home": icona con la "C" color menta su fondo grafite (colori da `DEFAULT_THEME`, vedi [Aspetto](../aspetto/README.md)).
4. In locale: copia `apps/web/.env.example` in `.env.local`, poi `npm run dev` / `npm test` / `npm run build` / `npm run check:bundle`.

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): stack e provider, piattaforma PWA, hosting e CI della tappa 1.

## Trappole note / attenzioni

- Variabili mancanti: `env.test.ts` e `route.test.ts` coprono l'errore chiaro e il 503 di `/api/health`.
- Supabase giù: `health.test.ts` copre che non venga lanciata un'eccezione.
- Segreti nel bundle client: `scripts/check-bundle.mjs` (in CI) fallisce se trova nomi o valori di chiavi segrete in `.next/static`. Solo `NEXT_PUBLIC_*` può stare nel client.
- Next.js è una versione recente: leggere `apps/web/node_modules/next/dist/docs/` prima di usare API nuove (vedi `apps/web/AGENTS.md`).
- La regione delle funzioni deve restare quella del database (`eu-central-1` = `fra1`): con la regione predefinita di Vercel (Washington) ogni lettura attraversa l'Atlantico e il cambio di schermata diventa lento.
- Le anteprime di Vercel hanno login obbligatorio: per provare da telefono usare il dominio di produzione.
- `.gitignore` esclude `.env*` ma non `.env.example`.
