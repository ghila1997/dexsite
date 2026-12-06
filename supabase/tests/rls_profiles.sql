-- Test anti-leak cross-tenant su public.profiles.
-- Esegue tutto in una transazione e fa ROLLBACK: non lascia dati.
-- Fallisce (exception) se un'asserzione non regge; altrimenti torna 'OK'.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.invalid');

do $$
declare
  a constant uuid := '00000000-0000-0000-0000-00000000000a';
  b constant uuid := '00000000-0000-0000-0000-00000000000b';
  n int;
begin
  -- il trigger ha creato un profilo per ciascuno
  select count(*) into n from public.profiles where owner_id in (a, b);
  if n <> 2 then raise exception 'trigger: attesi 2 profili, trovati %', n; end if;

  -- === come utente A ===
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.profiles;
  if n <> 1 then raise exception 'A vede % profili invece di 1', n; end if;

  select count(*) into n from public.profiles where owner_id = b;
  if n <> 0 then raise exception 'LEAK: A legge il profilo di B'; end if;

  update public.profiles set business_name = 'hack' where owner_id = b;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: A modifica il profilo di B'; end if;

  update public.profiles set business_name = 'mio' where owner_id = a;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a modificare il proprio profilo'; end if;

  -- aspetto: il proprio si cambia, quello di B no, un valore non valido no
  update public.profiles set theme_bg = 'chiaro', theme_accent = '#1a237e' where owner_id = a;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a cambiare il proprio aspetto'; end if;

  update public.profiles set theme_bg = 'chiaro' where owner_id = b;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: A cambia l''aspetto di B'; end if;

  begin
    update public.profiles set theme_accent = 'red;}body{display:none' where owner_id = a;
    raise exception 'accettato un accento non valido';
  exception when check_violation then null;
  end;

  begin
    update public.profiles set owner_id = b where owner_id = a;
    raise exception 'A ha potuto riassegnare il proprio profilo a B';
  exception when insufficient_privilege or check_violation then null;
  end;

  begin
    insert into public.profiles (owner_id) values (b);
    raise exception 'A ha potuto inserire una riga a nome di B';
  exception when insufficient_privilege or check_violation or unique_violation then null;
  end;

  begin
    delete from public.profiles where owner_id = b;
    raise exception 'A ha potuto cancellare un profilo';
  exception when insufficient_privilege then null;
  end;

  -- === come anonimo ===
  reset role;
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin
    perform 1 from public.profiles;
    raise exception 'anon puo'' leggere profiles';
  exception when insufficient_privilege then null;
  end;
  reset role;
end;
$$;

rollback;
select 'OK' as risultato;
