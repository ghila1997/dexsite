-- Tappa 3: clienti, cantieri, sopralluoghi, vocali e bucket audio.
-- Convenzione tenancy: owner_id + RLS + permessi minimi + chiavi composite
-- (id, owner_id) cosi' nessuno puo' agganciare i propri dati a quelli di un altro.

-- ===== clients =====
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  phone text,
  email text,
  notes text,
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);

-- ===== sites (cantieri) =====
create table public.sites (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_id uuid not null,
  address text not null check (length(btrim(address)) > 0),
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (client_id, owner_id) references public.clients (id, owner_id) on delete cascade
);

-- ===== inspections (sopralluoghi) =====
create table public.inspections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  site_id uuid not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  started_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (id, owner_id),
  foreign key (site_id, owner_id) references public.sites (id, owner_id) on delete cascade,
  check ((status = 'closed') = (closed_at is not null))
);

-- ===== voice_notes (vocali) =====
-- L'id lo genera il client: un nuovo tentativo di invio non crea duplicati.
create table public.voice_notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  inspection_id uuid not null,
  storage_path text not null,
  mime_type text not null,
  duration_ms integer not null check (duration_ms >= 0),
  size_bytes integer not null check (size_bytes >= 0),
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (inspection_id, owner_id) references public.inspections (id, owner_id) on delete cascade
);

create index sites_client_idx on public.sites (client_id);
create index inspections_site_idx on public.inspections (site_id);
create index voice_notes_inspection_idx on public.voice_notes (inspection_id, created_at);

-- ===== RLS =====
alter table public.clients enable row level security;
alter table public.sites enable row level security;
alter table public.inspections enable row level security;
alter table public.voice_notes enable row level security;

create policy clients_select_own on public.clients for select to authenticated
  using (owner_id = (select auth.uid()));
create policy clients_insert_own on public.clients for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy clients_update_own on public.clients for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy sites_select_own on public.sites for select to authenticated
  using (owner_id = (select auth.uid()));
create policy sites_insert_own on public.sites for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy inspections_select_own on public.inspections for select to authenticated
  using (owner_id = (select auth.uid()));
create policy inspections_insert_own on public.inspections for insert to authenticated
  with check (owner_id = (select auth.uid()) and status = 'open' and closed_at is null);
-- Si puo' modificare solo un sopralluogo aperto (cioe' chiuderlo): uno chiuso non si riapre.
create policy inspections_update_own_open on public.inspections for update to authenticated
  using (owner_id = (select auth.uid()) and status = 'open')
  with check (owner_id = (select auth.uid()));

create policy voice_notes_select_own on public.voice_notes for select to authenticated
  using (owner_id = (select auth.uid()));
-- Un vocale si aggiunge solo a un sopralluogo ancora aperto.
create policy voice_notes_insert_own_open on public.voice_notes for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.owner_id = (select auth.uid()) and i.status = 'open'
    )
  );

-- ===== Permessi minimi =====
revoke all on public.clients, public.sites, public.inspections, public.voice_notes from anon;
revoke all on public.clients, public.sites, public.inspections, public.voice_notes from authenticated;

grant select, insert on public.clients, public.sites, public.inspections, public.voice_notes to authenticated;
grant update (name, phone, email, notes) on public.clients to authenticated;
grant update (status, closed_at) on public.inspections to authenticated;

-- ===== Storage: bucket privato =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'audio', 'audio', false, 26214400,
  array['audio/mp4', 'audio/webm', 'audio/ogg', 'audio/mpeg', 'audio/aac', 'audio/x-m4a']
)
on conflict (id) do nothing;

-- Ognuno tocca solo la propria cartella: {owner_id}/...
create policy audio_select_own on storage.objects for select to authenticated
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy audio_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Nessuna policy di update/delete: i file non si modificano ne' si cancellano (per ora).
