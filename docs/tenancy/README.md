# Modulo: Tenancy

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Isolamento dei dati tra gli utenti: ogni dato appartiene a un `owner_id` e solo lui lo vede. Un account è un'attività (utente singolo). Contiene la tabella `profiles`. NON fa: team, organizzazioni, inviti, ruoli, sospensione o cancellazione di un account.

## Interfacce

- **Espone**: la **convenzione per tutte le tabelle con dati cliente**, da rispettare in ogni modulo futuro:
  1. colonna `owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade`;
  2. RLS attiva sulla tabella;
  3. policy per `authenticated` con `owner_id = (select auth.uid())` (e `with check` sulle scritture);
  4. permessi ridotti al minimo: `revoke all ... from anon` e solo i comandi che servono ad `authenticated`.
- **Consuma**: Supabase Auth (`auth.users`).

## Come funziona

- `public.profiles`: una riga per utente (`owner_id` chiave primaria, `business_name`, `created_at`).
- Il trigger `on_auth_user_created` (funzione `handle_new_user`, security definer, con `search_path` vuoto e non eseguibile dagli utenti) crea il profilo alla registrazione, copiando dai metadati dell'utente nome dell'impresa, telefono e il consenso (`terms_accepted_at`, che l'utente non può modificare). Vedi [Auth](../auth/README.md).
- Policy su `profiles`: solo `select` e `update` delle proprie righe. Nessuna di insert e delete: il profilo nasce dal trigger e muore con l'account (`on delete cascade`).
- Permessi: `anon` nessuno; `authenticated` solo `select` e `update`.
- Migrazioni in `supabase/migrations/` (applicate anche al progetto `cantiere`).

## Come si prova

Test anti-leak: incolla [supabase/tests/rls_profiles.sql](../../supabase/tests/rls_profiles.sql) nel SQL Editor di Supabase (o fallo eseguire a Claude): crea due utenti finti, verifica l'isolamento e fa rollback. Deve finire con `OK` e non lascia dati. Eseguito il 2026-12-01: `OK`.

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Tenancy: shared schema con owner_id + RLS" e "Tenancy: convenzione per le tabelle e permessi ridotti".

## Trappole note / attenzioni

- Il leak tra utenti è il bug più grave: **ogni nuova tabella con dati cliente deve avere un test analogo** a `rls_profiles.sql`.
- Supabase concede di default permessi larghi ad `anon` e `authenticated`; la RLS li filtra ma `TRUNCATE` e simili no. Vanno ridotti con `revoke` in ogni migrazione.
- Una tabella senza RLS attiva è leggibile da chiunque abbia la chiave pubblica. Dopo ogni migrazione controllare gli avvisi di sicurezza di Supabase.
- Il test SQL non entra nella CI (richiede il database vero): va rilanciato a mano a ogni modifica delle regole.
