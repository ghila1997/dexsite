-- Tappa 2: profili utente + regola di tenancy (owner_id + RLS).
-- Convenzione per TUTTE le tabelle con dati cliente: colonna owner_id
-- (default auth.uid()), RLS attiva, policy "solo le proprie righe".

create table public.profiles (
  owner_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  business_name text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (owner_id = (select auth.uid()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- Nessuna policy di insert/delete per gli utenti: il profilo nasce dal trigger
-- e muore con l'account (on delete cascade).

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (owner_id) values (new.id);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
