-- Preventivo bloccato dopo l'invio.
-- Il sopralluogo si chiude da solo quando il preventivo parte (route /api/quotes/[id]/sent);
-- da chiuso non cambia niente di cio' che va al cliente: righe "Lavori", opzioni e prezzi del preventivo.
-- Restano libere attivita' e note interne (zone 'tasks' e 'context'), il titolo, lo stato del preventivo
-- e i campi dell'invio. Per modificare si riapre (reopen_inspection), con una conferma nell'app.

-- ===== Righe "Lavori" di un sopralluogo chiuso =====
create function public.items_locked_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  insp uuid := coalesce(new.inspection_id, old.inspection_id);
  touches_quote boolean :=
    (tg_op <> 'INSERT' and old.zone = 'items') or (tg_op <> 'DELETE' and new.zone = 'items');
begin
  -- Durante l'eliminazione del sopralluogo il genitore non c'e' piu': si lascia passare la cascata.
  if touches_quote and exists (
    select 1 from public.inspections i where i.id = insp and i.status = 'closed'
  ) then
    raise exception 'inspection_locked' using errcode = 'P0001',
      hint = 'Il preventivo e'' bloccato: riapri il sopralluogo per modificarlo.';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger items_locked_guard
  before insert or update or delete on public.inspection_items
  for each row execute function public.items_locked_guard();

-- ===== Opzioni e prezzi del preventivo di un sopralluogo chiuso =====
-- quotes_fix_prices (stesso momento, nome prima in ordine alfabetico) copia i prezzi del profilo quando
-- il preventivo esce dalla bozza: quel passaggio resta permesso.
create function public.quotes_locked_guard()
returns trigger
language plpgsql
security invoker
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
       (new.material_markup, new.hourly_rate, new.daily_rate, new.price_rounding)
       is distinct from (old.material_markup, old.hourly_rate, old.daily_rate, old.price_rounding)
       and not (old.status = 'draft' and new.status <> 'draft')
     )
  then
    raise exception 'inspection_locked' using errcode = 'P0001',
      hint = 'Il preventivo e'' bloccato: riapri il sopralluogo per modificarlo.';
  end if;
  return new;
end;
$$;

create trigger quotes_locked_guard
  before update on public.quotes
  for each row execute function public.quotes_locked_guard();
