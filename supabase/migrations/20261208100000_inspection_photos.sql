-- Foto del sopralluogo: del sopralluogo ("libere") o di una voce. Solo per l'artigiano (non vanno nel PDF).
-- Stesse regole dei vocali: id nato sul telefono (un nuovo tentativo non crea doppioni), owner_id + RLS,
-- chiavi composite, bucket privato con la prima cartella = utente.

-- Una foto puo' stare solo su una voce dello stesso sopralluogo: serve questa chiave per il collegamento.
alter table public.inspection_items
  add constraint inspection_items_id_inspection_owner_key unique (id, inspection_id, owner_id);

create table public.inspection_photos (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  inspection_id uuid not null,
  item_id uuid,
  storage_path text not null check (length(storage_path) between 1 and 300),
  size_bytes integer not null check (size_bytes >= 0 and size_bytes <= 10485760),
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (inspection_id, owner_id) references public.inspections (id, owner_id) on delete cascade,
  -- Voce eliminata: la foto resta, torna tra quelle del sopralluogo.
  foreign key (item_id, inspection_id, owner_id) references public.inspection_items (id, inspection_id, owner_id)
    on delete set null (item_id)
);
create index inspection_photos_inspection_idx on public.inspection_photos (inspection_id, created_at);
create index inspection_photos_item_idx on public.inspection_photos (item_id);

alter table public.inspection_photos enable row level security;

create policy photos_select_own on public.inspection_photos for select to authenticated
  using (owner_id = (select auth.uid()));
-- Come i vocali: si aggiungono solo a un sopralluogo aperto.
create policy photos_insert_own_open on public.inspection_photos for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.inspections i
      where i.id = inspection_id and i.owner_id = (select auth.uid()) and i.status = 'open'
    )
  );
create policy photos_update_own on public.inspection_photos for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy photos_delete_own on public.inspection_photos for delete to authenticated
  using (owner_id = (select auth.uid()));

revoke all on public.inspection_photos from anon, authenticated;
grant select, insert, delete on public.inspection_photos to authenticated;
-- Si sposta solo da una voce all'altra (o tra quelle del sopralluogo).
grant update (item_id) on public.inspection_photos to authenticated;

-- ===== Bucket privato delle foto (gia' ridotte sul telefono: JPEG di circa 300 KB) =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 10485760, array['image/jpeg'])
on conflict (id) do nothing;

create policy photos_file_select_own on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy photos_file_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy photos_file_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
