-- Tappa 4: documento vivo (righe a tre zone) e stato di elaborazione dei vocali.

-- ===== Elaborazione dei vocali =====
alter table public.voice_notes
  add column status text not null default 'pending'
    check (status in ('pending', 'transcribing', 'extracting', 'done', 'error')),
  add column transcript text,
  add column error text,
  add column claimed_at timestamptz,
  add column processed_at timestamptz;

create policy voice_notes_update_own on public.voice_notes for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant update (status, transcript, error, claimed_at, processed_at) on public.voice_notes to authenticated;

-- ===== Righe del documento =====
create table public.inspection_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  inspection_id uuid not null,
  zone text not null check (zone in ('context', 'items', 'tasks')),
  title text not null check (length(btrim(title)) > 0),
  detail text,
  room text,
  quantity numeric,
  unit text,
  visibility text not null default 'pdf' check (visibility in ('pdf', 'internal')),
  excluded boolean not null default false,
  -- "toccata a mano": modificata, spostata o riordinata dall'utente. L'AI non la sovrascrive mai.
  touched boolean not null default false,
  done boolean not null default false,
  blocks_price boolean not null default false,
  linked_item_id uuid,
  source_note_id uuid,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (inspection_id, owner_id) references public.inspections (id, owner_id) on delete cascade,
  foreign key (linked_item_id, owner_id) references public.inspection_items (id, owner_id),
  foreign key (source_note_id, owner_id) references public.voice_notes (id, owner_id)
);

create index inspection_items_inspection_idx on public.inspection_items (inspection_id, zone, sort_order);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger inspection_items_updated_at
  before update on public.inspection_items
  for each row execute function public.set_updated_at();

alter table public.inspection_items enable row level security;

create policy items_select_own on public.inspection_items for select to authenticated
  using (owner_id = (select auth.uid()));
create policy items_insert_own on public.inspection_items for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy items_update_own on public.inspection_items for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

revoke all on public.inspection_items from anon;
revoke all on public.inspection_items from authenticated;
grant select, insert on public.inspection_items to authenticated;
grant update (zone, title, detail, room, quantity, unit, visibility, excluded, touched, done,
              blocks_price, linked_item_id, sort_order)
  on public.inspection_items to authenticated;
