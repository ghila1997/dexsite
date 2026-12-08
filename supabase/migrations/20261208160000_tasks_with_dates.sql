-- Attivita' con la data, e attivita' libere (senza sopralluogo).
-- Le attivita' restano righe di inspection_items nella zona 'tasks': quelle dettate nei vocali e quelle scritte a mano.
-- Una scritta a mano puo' non avere il sopralluogo; allora puo' avere un cliente (facoltativo).
-- Con il sopralluogo il cliente e' il suo: client_id resta vuoto, cosi' segue anche un'assegnazione fatta dopo.

alter table public.inspection_items
  alter column inspection_id drop not null,
  add column client_id uuid,
  add column due_date date,
  add column due_time time,
  add constraint inspection_items_client_id_owner_id_fkey
    foreign key (client_id, owner_id) references public.clients (id, owner_id) on delete cascade,
  -- Senza sopralluogo solo un'attivita'.
  add constraint inspection_items_free_only_tasks check (inspection_id is not null or zone = 'tasks'),
  -- Il cliente si scrive solo sulle attivita' libere.
  add constraint inspection_items_client_only_free check (client_id is null or (inspection_id is null and zone = 'tasks')),
  -- L'ora solo con il giorno.
  add constraint inspection_items_time_needs_date check (due_time is null or due_date is not null);

create index inspection_items_free_tasks_idx on public.inspection_items (owner_id, due_date) where inspection_id is null;
create index inspection_items_due_idx on public.inspection_items (owner_id, due_date) where zone = 'tasks' and done = false;

-- Un'attivita' si puo' spostare da un sopralluogo all'altro (o staccare); le altre righe no:
-- altrimenti si porterebbero righe fuori da un preventivo bloccato.
create function public.items_move_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.inspection_id is distinct from old.inspection_id and (old.zone <> 'tasks' or new.zone <> 'tasks') then
    raise exception 'item_move_not_allowed' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger items_move_guard
  before update on public.inspection_items
  for each row execute function public.items_move_guard();

revoke execute on function public.items_move_guard() from public, anon, authenticated;

grant update (inspection_id, client_id, due_date, due_time) on public.inspection_items to authenticated;
