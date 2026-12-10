-- Unita' da una lista chiusa (DECISIONS 2026-12-10): mq, ml, mc, pz, kg, l, ore, giornate; null = a corpo.
-- Prima le unita' scritte a mano diventano quelle della lista (lo stesso elenco di `normalizeUnit`), poi la regola.

create or replace function pg_temp.to_unit(u text) returns text language sql immutable as $$
  select case lower(regexp_replace(btrim(coalesce(u, '')), '\s+', ' ', 'g'))
    when '' then null
    when 'mq' then 'mq' when 'm2' then 'mq' when 'm²' then 'mq' when 'metri quadri' then 'mq' when 'metro quadro' then 'mq'
    when 'metri quadrati' then 'mq' when 'metro quadrato' then 'mq'
    when 'ml' then 'ml' when 'm' then 'ml' when 'mt' then 'ml' when 'metri' then 'ml' when 'metro' then 'ml'
    when 'metri lineari' then 'ml' when 'metro lineare' then 'ml'
    when 'mc' then 'mc' when 'm3' then 'mc' when 'm³' then 'mc' when 'metri cubi' then 'mc' when 'metro cubo' then 'mc'
    when 'l' then 'l' when 'lt' then 'l' when 'litri' then 'l' when 'litro' then 'l'
    when 'kg' then 'kg' when 'chili' then 'kg' when 'chilo' then 'kg'
    when 'ore' then 'ore' when 'ora' then 'ore' when 'h' then 'ore'
    when 'giornate' then 'giornate' when 'giornata' then 'giornate' when 'gg' then 'giornate' when 'giorno' then 'giornate'
    when 'giorni' then 'giornate'
    else 'pz'  -- pezzi, cad., sacchi, rotoli, punti, viaggi...: tutto cio' che si conta
  end
$$;

update public.inspection_items set unit = pg_temp.to_unit(unit) where unit is distinct from pg_temp.to_unit(unit);
update public.catalog_items set unit = pg_temp.to_unit(unit) where unit is distinct from pg_temp.to_unit(unit);

alter table public.inspection_items add constraint inspection_items_unit_check
  check (unit is null or unit in ('mq', 'ml', 'mc', 'pz', 'kg', 'l', 'ore', 'giornate'));
alter table public.catalog_items add constraint catalog_items_unit_check
  check (unit is null or unit in ('mq', 'ml', 'mc', 'pz', 'kg', 'l', 'ore', 'giornate'));
