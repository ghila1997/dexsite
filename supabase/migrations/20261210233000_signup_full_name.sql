-- Nome e cognome dell'artigiano chiesti in registrazione: il nome va nel saluto in Home.
alter table public.profiles
  add column last_name text check (last_name is null or char_length(last_name) between 1 and 60);

grant update (last_name) on public.profiles to authenticated;

-- La registrazione passa anche first_name e last_name nei metadati: si copiano nel profilo.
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
  fname text := nullif(left(btrim(coalesce(meta ->> 'first_name', '')), 40), '');
  lname text := nullif(left(btrim(coalesce(meta ->> 'last_name', '')), 60), '');
begin
  insert into public.profiles (owner_id, business_name, phone, first_name, last_name, terms_accepted_at)
  values (
    new.id,
    biz,
    tel,
    fname,
    lname,
    case when meta ->> 'terms_accepted' = 'true' then now() end
  );
  insert into public.billing (owner_id) values (new.id);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
