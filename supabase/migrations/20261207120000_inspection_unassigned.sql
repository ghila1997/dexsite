-- Registrazione rapida: un sopralluogo puo' nascere senza cantiere ("Da assegnare") e riceverlo dopo.
-- La chiave composita (site_id, owner_id) resta: con site_id null non controlla nulla (MATCH SIMPLE),
-- con un valore accetta solo cantieri dello stesso proprietario.
alter table public.inspections alter column site_id drop not null;

-- Cliente e indirizzo nominati nel vocale (proposta dell'AI, mai applicata da sola).
alter table public.inspections
  add column client_hint jsonb check (client_hint is null or jsonb_typeof(client_hint) = 'object');

grant update (site_id, client_hint) on public.inspections to authenticated;
