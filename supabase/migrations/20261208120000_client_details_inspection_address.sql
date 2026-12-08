-- Cliente con i suoi dati, indirizzo sul sopralluogo (via i "cantieri").
-- Passo 1 di 2, solo aggiunte: la versione dell'app ancora online continua a funzionare.
-- Il passo 2 (20261208130000) ricopia i dati e toglie sites/site_id dopo il rilascio del codice nuovo.

-- ===== clients: indirizzo proprio e dati fiscali =====
alter table public.clients
  add column address text check (address is null or char_length(address) between 1 and 200),
  add column tax_code text check (tax_code is null or char_length(tax_code) between 1 and 32),
  add column vat_number text check (vat_number is null or char_length(vat_number) between 1 and 32);

grant update (address, tax_code, vat_number) on public.clients to authenticated;

-- ===== inspections: cliente e indirizzo dei lavori =====
alter table public.inspections
  add column client_id uuid,
  add column address text check (address is null or char_length(address) between 1 and 200),
  add constraint inspections_client_fk foreign key (client_id, owner_id)
    references public.clients (id, owner_id) on delete cascade;

create index inspections_client_idx on public.inspections (client_id, started_at desc);

grant update (client_id, address) on public.inspections to authenticated;

-- ===== Dati esistenti =====
update public.inspections i
set client_id = s.client_id, address = left(btrim(s.address), 200)
from public.sites s
where s.id = i.site_id and i.client_id is null;

-- Il cliente senza indirizzo prende quello del suo primo cantiere.
update public.clients c
set address = left(btrim(s.address), 200)
from (
  select distinct on (client_id) client_id, address
  from public.sites
  order by client_id, created_at
) s
where s.client_id = c.id and c.address is null;

-- ===== Ricerca: cliente, indirizzo del sopralluogo, titolo, voci =====
create or replace function public.search_inspections(q text)
returns setof uuid
language sql
stable
security invoker
set search_path = ''
as $$
  with words as (
    select distinct '%' || replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat
    from unnest(regexp_split_to_array(lower(trim(coalesce(q, ''))), '\s+')) as w
    where w <> ''
    limit 6
  )
  select i.id
  from public.inspections i
  left join public.clients c on c.id = i.client_id
  where exists (select 1 from words)
    and not exists (
      select 1 from words
      where not (
        lower(coalesce(i.title, '')) like words.pat
        or lower(coalesce(i.address, '')) like words.pat
        or lower(coalesce(c.name, '')) like words.pat
        or exists (
          select 1 from public.inspection_items it
          where it.inspection_id = i.id
            and (lower(it.title) like words.pat or lower(coalesce(it.room, '')) like words.pat)
        )
      )
    )
  order by i.started_at desc
  limit 200;
$$;
