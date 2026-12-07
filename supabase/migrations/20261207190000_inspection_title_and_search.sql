-- Titolo del lavoro e ricerca in Home.
-- title: "Rifacimento bagno", "Impianto elettrico". Lo propone l'AI leggendo tutto il sopralluogo
--   (alla chiusura o quando si prepara l'invio) oppure lo scrive l'artigiano.
-- title_source: chi l'ha scritto. 'user' = scritto a mano: l'AI non lo tocca piu'.

alter table public.inspections
  add column title text check (title is null or (char_length(title) between 1 and 80)),
  add column title_source text check (title_source in ('ai', 'user')),
  add constraint inspections_title_pair check ((title is null) = (title_source is null));

grant update (title, title_source) on public.inspections to authenticated;

-- Ricerca: ogni parola deve comparire nel cliente, nell'indirizzo, nel titolo o nelle voci
-- (titolo e stanza). Con i permessi di chi chiama: la RLS lascia vedere solo i suoi sopralluoghi.
create function public.search_inspections(q text)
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
  left join public.sites s on s.id = i.site_id
  left join public.clients c on c.id = s.client_id
  where exists (select 1 from words)
    and not exists (
      select 1 from words
      where not (
        lower(coalesce(i.title, '')) like words.pat
        or lower(coalesce(s.address, '')) like words.pat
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

revoke all on function public.search_inspections(text) from public, anon;
grant execute on function public.search_inspections(text) to authenticated;
