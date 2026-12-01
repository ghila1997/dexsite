# Cantiere

> Indice del progetto. Descrive lo stato attuale del sistema — non i piani.
> Ultimo allineamento: 2026-12-01

## Cos'è

App per artigiani: dai vocali del sopralluogo ottiene voci di lavoro divise e modificabili, un report per il cliente, le attività da fare e una bozza di preventivo esportabile in PDF e inviabile. Modello: abbonamento flat mensile.

## Scala e vincoli

- Team: 1 persona
- Scala attuale: micro-SaaS
- Stack: Next.js (PWA) + Supabase + Deepgram + OpenAI

## Architettura in breve

Monolite Next.js (PWA mobile-first) su PaaS, Supabase per auth, Postgres e storage audio. Tenancy shared schema con `owner_id` + RLS (un account = un'attività). Trascrizione (Deepgram) ed estrazione (OpenAI) in job asincroni. Wrap nativo con Capacitor solo se la PWA mostra limiti.

## Moduli

| Modulo | Responsabilità | Stato | Docs |
|---|---|---|---|
| Fondamenta | Repo, deploy, CI | attivo | [README](docs/fondamenta/README.md) |
| Auth | Accesso con email e password (Supabase Auth) | attivo | [README](docs/auth/README.md) |
| Tenancy | Isolamento dati per attività (`owner_id` + RLS) | attivo | [README](docs/tenancy/README.md) |
| Clienti e cantieri | Anagrafica cliente, indirizzo, cantiere per lavoro | pianificato | — |
| Sopralluogo | Sessione aperta/chiusa, registrazione vocali in sequenza | pianificato | — |
| Storage audio | Salvataggio file audio | pianificato | — |
| Job asincroni | Coda e stato di trascrizione/AI | pianificato | — |
| Estrazione voci | Trascrizione + divisione in voci modificabili | pianificato | — |
| Report | Riassunto del sopralluogo per il cliente | pianificato | — |
| Attività | Task generati dal parlato, con scadenza | pianificato | — |
| Listino | Prezzi e voci ricorrenti dell'artigiano | pianificato | — |
| Preventivo | Bozza da voci, prezzi, totali, IVA, versioni | pianificato | — |
| Export e invio | PDF/altri formati, invio email/WhatsApp | pianificato | — |
| Billing | Abbonamento flat (Stripe Checkout + webhook) | pianificato | — |

## Documenti

- [DECISIONS.md](DECISIONS.md) — log delle decisioni architetturali (append-only)
- [ROADMAP.md](ROADMAP.md) — ordine di implementazione dei moduli
- `notes/` — idee non ancora decise
