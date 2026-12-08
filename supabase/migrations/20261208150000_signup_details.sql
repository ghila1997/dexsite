-- Registrazione piu' completa: nome dell'impresa, telefono e consenso a privacy e condizioni
-- arrivano con la registrazione (metadati dell'utente) e il trigger li copia nel profilo.
-- terms_accepted_at non e' modificabile dall'utente: nessun permesso di update sulla colonna.

alter table public.profiles add column terms_accepted_at timestamptz;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  biz text := nullif(left(btrim(coalesce(meta ->> 'business_name', '')), 100), '');
  tel text := nullif(left(btrim(coalesce(meta ->> 'phone', '')), 40), '');
begin
  insert into public.profiles (owner_id, business_name, phone, terms_accepted_at)
  values (
    new.id,
    biz,
    tel,
    case when meta ->> 'terms_accepted' = 'true' then now() end
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
