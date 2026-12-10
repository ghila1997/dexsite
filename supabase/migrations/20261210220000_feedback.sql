-- Pareri: segnalazioni di problemi, idee e voto (pollice su o giu') dell'artigiano; errori registrati dall'app.
-- L'artigiano scrive e rilegge solo i suoi; nessuno li modifica o li cancella dall'app (si leggono dal pannello di Supabase).

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- problem: qualcosa non va; idea: cosa servirebbe; rating: pollice su (1), giu' (-1) o "Non ora" (null).
  kind text not null check (kind in ('problem', 'idea', 'rating')),
  body text check (body is null or char_length(body) between 1 and 2000),
  rating smallint check (rating is null or rating in (-1, 1)),
  -- Quale domanda ha avuto la risposta (es. after_3_sent): una sola risposta per domanda.
  prompt text check (prompt is null or prompt ~ '^[a-z0-9_]{1,40}$'),
  -- {owner_id}/{id}.jpg nel bucket privato "feedback".
  screenshot_path text,
  -- Schermate aperte, errori recenti, telefono, versione, sito o app degli store.
  context jsonb not null default '{}'::jsonb check (pg_column_size(context) <= 16384),
  created_at timestamptz not null default now(),
  constraint feedback_text_needed check (kind = 'rating' or body is not null),
  constraint feedback_rating_shape check (kind <> 'rating' or (prompt is not null and screenshot_path is null)),
  constraint feedback_rating_only_on_rating check (kind = 'rating' or rating is null),
  constraint feedback_screenshot_own_folder check (screenshot_path is null or screenshot_path like owner_id::text || '/%')
);

create unique index feedback_one_answer_per_prompt on public.feedback (owner_id, prompt) where prompt is not null;
create index feedback_owner_created on public.feedback (owner_id, created_at desc);
create index feedback_created on public.feedback (created_at desc);

alter table public.feedback enable row level security;

create policy feedback_select_own on public.feedback
  for select to authenticated using (owner_id = (select auth.uid()));
create policy feedback_insert_own on public.feedback
  for insert to authenticated with check (owner_id = (select auth.uid()));

revoke all on public.feedback from anon;
revoke update, delete, truncate on public.feedback from authenticated;

-- Al massimo 20 segnalazioni o idee al giorno per persona (il voto non conta: ce n'e' uno per domanda).
create function public.feedback_rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind <> 'rating' and (
    select count(*) from public.feedback f
    where f.owner_id = new.owner_id and f.kind <> 'rating' and f.created_at > now() - interval '24 hours'
  ) >= 20 then
    raise exception 'feedback_rate_limit' using errcode = 'P0001';
  end if;
  new.created_at := now();
  return new;
end;
$$;

create trigger feedback_rate_limit before insert on public.feedback
  for each row execute function public.feedback_rate_limit();

-- Errori che l'app vede da sola (pagina rotta, errore di script, risposta 5xx del nostro server).
create table public.app_errors (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  source text not null check (source in ('render', 'script', 'promise', 'request')),
  message text not null check (char_length(message) between 1 and 500),
  -- Codice dell'errore del server (digest di Next), per trovarlo nei log.
  digest text check (digest is null or char_length(digest) <= 100),
  page text check (page is null or char_length(page) <= 300),
  context jsonb not null default '{}'::jsonb check (pg_column_size(context) <= 8192),
  created_at timestamptz not null default now()
);

create index app_errors_created on public.app_errors (created_at desc);
create index app_errors_owner_created on public.app_errors (owner_id, created_at desc);

alter table public.app_errors enable row level security;

-- Solo scrivere: l'artigiano non rilegge gli errori (non gli servono).
create policy app_errors_insert_own on public.app_errors
  for insert to authenticated with check (owner_id = (select auth.uid()));

revoke all on public.app_errors from anon;
revoke select, update, delete, truncate on public.app_errors from authenticated;

-- Un errore che si ripete a raffica non riempie la tabella: oltre 100 al giorno per persona si scartano in silenzio.
create function public.app_errors_cap() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (
    select count(*) from public.app_errors e
    where e.owner_id = new.owner_id and e.created_at > now() - interval '24 hours'
  ) >= 100 then
    return null;
  end if;
  new.created_at := now();
  return new;
end;
$$;

create trigger app_errors_cap before insert on public.app_errors
  for each row execute function public.app_errors_cap();

revoke execute on function public.feedback_rate_limit() from public, anon, authenticated;
revoke execute on function public.app_errors_cap() from public, anon, authenticated;

-- Bucket privato degli screenshot allegati: {owner_id}/{id}.jpg. Ognuno carica e legge solo la propria cartella.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('feedback', 'feedback', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy feedback_files_select_own on storage.objects for select to authenticated
  using (bucket_id = 'feedback' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy feedback_files_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'feedback' and (storage.foldername(name))[1] = (select auth.uid())::text);
