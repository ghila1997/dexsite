-- Voce unica: niente piu' tipi di riga (materiale, lavoro, manodopera a tempo, spesa).
--
-- Ogni voce ha un prezzo e una manodopera: acquisto (facoltativo) + ricarico = vendita, piu' il tempo di lavoro
-- (a parte nella riga Manodopera, o incluso nel prezzo della voce). In alternativa il prezzo finale scritto a mano:
--   final_price: prezzo finale per unita' della voce, tutto compreso (materiale e manodopera). Con questo la voce
--     vale quantita' x final_price; acquisto e tempo servono solo al margine. null = prezzo calcolato.
-- Tolti: il tipo (kind) di voci e listino, il materiale compreso (material_included, included_material),
-- la tariffa a giornata (daily_rate: una sola tariffa, a ora) e la vista "Per categoria" (group_mode 'kind').
-- I dati di prima sono solo di prova: nessuna conversione.

alter table public.inspection_items
  add column final_price numeric check (final_price is null or (final_price >= 0 and final_price <= 10000000)),
  drop column kind,
  drop column material_included,
  drop column included_material;

alter table public.catalog_items
  drop column kind,
  drop column material_included,
  drop column included_material;

grant update (final_price) on public.inspection_items to authenticated;

update public.quotes set group_mode = 'none' where group_mode = 'kind';
update public.profiles set default_group_mode = 'none' where default_group_mode = 'kind';
alter table public.quotes drop constraint quotes_group_mode_check;
alter table public.quotes add constraint quotes_group_mode_check check (group_mode in ('none', 'room'));
alter table public.profiles drop constraint profiles_default_group_mode_check;
alter table public.profiles add constraint profiles_default_group_mode_check check (default_group_mode in ('none', 'room'));

-- Una sola tariffa al cliente, a ora: la tariffa a giornata se ne va (anche dai prezzi fissati all'invio).
create or replace function public.quotes_fix_prices()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  prof record;
begin
  if old.status = 'draft' and new.status <> 'draft' then
    select p.default_markup, p.hourly_rate, p.price_rounding
      into prof
      from public.profiles p
      where p.owner_id = new.owner_id;
    if found then
      new.material_markup := prof.default_markup;
      new.hourly_rate := prof.hourly_rate;
      new.price_rounding := prof.price_rounding;
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.quotes_locked_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.inspections i where i.id = new.inspection_id and i.status = 'closed') then
    return new;
  end if;
  if (new.group_mode, new.vat_rate, new.discount, new.included_notes, new.excluded_notes, new.conditions, new.group_settings)
     is distinct from
     (old.group_mode, old.vat_rate, old.discount, old.included_notes, old.excluded_notes, old.conditions, old.group_settings)
     or (
       (new.material_markup, new.hourly_rate, new.price_rounding)
       is distinct from (old.material_markup, old.hourly_rate, old.price_rounding)
       and not (old.status = 'draft' and new.status <> 'draft')
     )
  then
    raise exception 'inspection_locked' using errcode = 'P0001',
      hint = 'Il preventivo e'' bloccato: riapri il sopralluogo per modificarlo.';
  end if;
  return new;
end;
$$;

alter table public.quotes drop column daily_rate;
alter table public.profiles drop column daily_rate;
