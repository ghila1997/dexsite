-- Eliminare, riaprire, ricordare le voci tolte.
-- Sostituisce "nessuna cancellazione" (DECISIONS 2026-12-01, tappa 3): vedi la voce del 2026-12-07.

-- ===== Collegamenti tra righe e vocali: se l'altro capo sparisce, il collegamento si svuota =====
alter table public.inspection_items
  drop constraint inspection_items_linked_item_id_owner_id_fkey,
  add constraint inspection_items_linked_item_id_owner_id_fkey
    foreign key (linked_item_id, owner_id) references public.inspection_items (id, owner_id)
    on delete set null (linked_item_id),
  drop constraint inspection_items_source_note_id_owner_id_fkey,
  add constraint inspection_items_source_note_id_owner_id_fkey
    foreign key (source_note_id, owner_id) references public.voice_notes (id, owner_id)
    on delete set null (source_note_id);

create index if not exists inspection_items_source_note_idx on public.inspection_items (source_note_id);

-- ===== Voci tolte a mano: l'AI non le ricrea dai vocali successivi =====
create table public.removed_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  inspection_id uuid not null,
  -- zona + titolo normalizzato (minuscolo, spazi singoli): vedi removedKey in merge.ts
  title_key text not null check (length(title_key) between 1 and 400),
  created_at timestamptz not null default now(),
  foreign key (inspection_id, owner_id) references public.inspections (id, owner_id) on delete cascade
);
create index removed_items_inspection_idx on public.removed_items (inspection_id);

alter table public.removed_items enable row level security;
create policy removed_items_select_own on public.removed_items for select to authenticated
  using (owner_id = (select auth.uid()));
create policy removed_items_insert_own on public.removed_items for insert to authenticated
  with check (owner_id = (select auth.uid()));
revoke all on public.removed_items from anon, authenticated;
grant select, insert on public.removed_items to authenticated;

-- ===== Eliminazioni: solo le proprie righe; i figli vanno via a cascata =====
create policy clients_delete_own on public.clients for delete to authenticated
  using (owner_id = (select auth.uid()));
create policy sites_delete_own on public.sites for delete to authenticated
  using (owner_id = (select auth.uid()));
create policy inspections_delete_own on public.inspections for delete to authenticated
  using (owner_id = (select auth.uid()));
create policy voice_notes_delete_own on public.voice_notes for delete to authenticated
  using (owner_id = (select auth.uid()));
create policy items_delete_own on public.inspection_items for delete to authenticated
  using (owner_id = (select auth.uid()));
grant delete on public.clients, public.sites, public.inspections, public.voice_notes, public.inspection_items
  to authenticated;

-- Indirizzo del cantiere modificabile
create policy sites_update_own on public.sites for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant update (address) on public.sites to authenticated;

-- File audio: ognuno cancella solo nella propria cartella
create policy audio_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'audio' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ===== Riaprire un sopralluogo chiuso =====
-- La regola di update vale solo sui sopralluoghi aperti; riaprire passa da qui e fa solo questo.
create function public.reopen_inspection(p_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with r as (
    update public.inspections
       set status = 'open', closed_at = null
     where id = p_id and owner_id = (select auth.uid()) and status = 'closed'
    returning 1
  )
  select exists (select 1 from r);
$$;
revoke all on function public.reopen_inspection(uuid) from public, anon;
grant execute on function public.reopen_inspection(uuid) to authenticated;
