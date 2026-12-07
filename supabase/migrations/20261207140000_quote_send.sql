-- Tappa 7: PDF e condivisione.
-- number / number_year: "Preventivo n. 2026-001", progressivo per artigiano e per anno, assegnato
--   quando si prepara il primo invio e poi fisso. Si scrive solo dalla funzione reserve_quote_number:
--   nessun permesso di colonna, l'app non puo' sceglierlo.
-- sent_snapshot: il preventivo come l'ha ricevuto il cliente all'ultimo invio (dati impresa e cliente
--   compresi). Un nuovo invio lo sostituisce: nessuna versione multipla.

alter table public.quotes
  add column number integer check (number > 0),
  add column number_year smallint check (number_year between 2000 and 2999),
  add column sent_snapshot jsonb check (sent_snapshot is null or jsonb_typeof(sent_snapshot) = 'object'),
  add constraint quotes_number_pair check ((number is null) = (number_year is null)),
  add constraint quotes_number_unique unique (owner_id, number_year, number);

grant update (sent_snapshot) on public.quotes to authenticated;

-- Assegna il numero se manca (anno di Roma), e lo restituisce. Gira con i permessi del proprietario
-- della funzione ma tocca solo un preventivo dell'utente che chiama.
create function public.reserve_quote_number(p_quote_id uuid)
returns table (number integer, number_year smallint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  y smallint := extract(year from (now() at time zone 'Europe/Rome'))::smallint;
  cur_number integer;
  cur_year smallint;
begin
  if uid is null then
    raise exception 'non autenticato' using errcode = '42501';
  end if;

  select q.number, q.number_year into cur_number, cur_year
    from public.quotes q
    where q.id = p_quote_id and q.owner_id = uid
    for update;
  if not found then
    raise exception 'preventivo non trovato' using errcode = 'P0002';
  end if;

  if cur_number is null then
    -- Due preparazioni in contemporanea dello stesso artigiano non prendono lo stesso numero.
    perform pg_advisory_xact_lock(hashtext('quote_number:' || uid::text || ':' || y::text));
    select coalesce(max(q.number), 0) + 1 into cur_number
      from public.quotes q
      where q.owner_id = uid and q.number_year = y;
    cur_year := y;
    update public.quotes q set number = cur_number, number_year = cur_year where q.id = p_quote_id;
  end if;

  return query select cur_number, cur_year;
end;
$$;

revoke all on function public.reserve_quote_number(uuid) from public, anon;
grant execute on function public.reserve_quote_number(uuid) to authenticated;

-- Logo: solo PNG e JPG (il generatore del PDF non legge il WEBP).
update storage.buckets set allowed_mime_types = array['image/png', 'image/jpeg'] where id = 'logos';
