# Cantiere

> Indice del progetto. Descrive lo stato attuale del sistema — non i piani.
> Ultimo allineamento: 2026-12-01

## Cos'è

App per artigiani: durante il sopralluogo (anche senza rete) l'artigiano registra più vocali; a ogni vocale un documento vivo a tre zone (Contesto, Voci di preventivo, Attività) si aggiorna. A sopralluogo chiuso mette prezzi (proposti dal suo listino), ordine, IVA, sconto e condizioni; il preventivo esce in PDF e si invia per mail con tracciamento dell'apertura. Modello: abbonamento flat mensile.

## Scala e vincoli

- Team: 1 persona
- Scala attuale: micro-SaaS
- Stack: Next.js (PWA) + Supabase + Deepgram + OpenAI

## Architettura in breve

Monolite Next.js (PWA mobile-first) su PaaS, Supabase per auth, Postgres e storage audio. Tenancy shared schema con `owner_id` + RLS (un account = un'attività). Trascrizione (Deepgram) ed estrazione (OpenAI) in job asincroni. La registrazione è offline-first (coda locale nel browser). Wrap nativo con Capacitor solo se la PWA mostra limiti.

## Moduli

| Modulo | Responsabilità | Stato | Docs |
|---|---|---|---|
| Fondamenta | Repo, deploy, CI | attivo | [README](docs/fondamenta/README.md) |
| Auth | Accesso con email e password (Supabase Auth) | attivo | [README](docs/auth/README.md) |
| Tenancy | Isolamento dati per attività (`owner_id` + RLS) | attivo | [README](docs/tenancy/README.md) |
| Clienti e cantieri | Anagrafica cliente, indirizzo, cantiere per lavoro | attivo | [README](docs/clienti/README.md) |
| Sopralluogo | Sessione aperta/chiusa, vocali in sequenza, coda offline (registra senza rete, invia appena c'è connessione); foto rimandate | attivo | [README](docs/sopralluogo/README.md) |
| Storage | Salvataggio file audio (attivo, vedi Sopralluogo) e foto (rimandate) | parziale | [README](docs/sopralluogo/README.md) |
| Job asincroni | Coda e stato di trascrizione/AI | pianificato | — |
| Documento sopralluogo | Documento vivo a 3 zone (Contesto, Voci, Attività): righe con origine, ambiente, attributi, flag "toccata a mano", ordine, nota "PDF / interna", spostamento tra zone | pianificato | — |
| Estrazione | Trascrizione + estrazione AI che alimenta il documento con merge non distruttivo | pianificato | — |
| Attività | Terza zona del documento: mail, telefonate, conferme; collegabili a una voce (`blocca il prezzo`), con promemoria | pianificato | — |
| Listino | Prezzi e voci ricorrenti; propone i prezzi in chiusura (l'AI non li inventa) | pianificato | — |
| Preventivo | Chiusura: avviso voci non prezzabili, prezzi, ordine, IVA, sconto, condizioni; voci escluse fuori dal totale | pianificato | — |
| Export e invio | PDF (con sezione "non compreso"), invio mail con tracciamento apertura (best effort) | pianificato | — |
| Billing | Abbonamento flat (Stripe Checkout + webhook) | pianificato | — |

## Documenti

- [DECISIONS.md](DECISIONS.md) — log delle decisioni architetturali (append-only)
- [ROADMAP.md](ROADMAP.md) — ordine di implementazione dei moduli
- `notes/` — idee non ancora decise
