-- Test anti-leak per quotes e i predefiniti del profilo.
-- Tutto in una transazione con ROLLBACK: non lascia dati. Torna 'OK' se tutto regge.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.invalid');

do $$
declare
  a constant uuid := '00000000-0000-0000-0000-00000000000a';
  b constant uuid := '00000000-0000-0000-0000-00000000000b';
  ca uuid; sa uuid; ia uuid; qa uuid;
  n int;
begin
  -- ===== A: sopralluogo e preventivo =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  insert into public.clients (name) values ('Cliente A') returning id into ca;
  insert into public.sites (client_id, address) values (ca, 'Via A') returning id into sa;
  insert into public.inspections (site_id) values (sa) returning id into ia;
  insert into public.quotes (inspection_id, vat_rate, conditions) values (ia, 10, 'Pagamento a 30 giorni') returning id into qa;

  -- un solo preventivo per sopralluogo: il secondo inserimento non fa nulla
  insert into public.quotes (inspection_id) values (ia) on conflict (inspection_id) do nothing;
  select count(*) into n from public.quotes where inspection_id = ia;
  if n <> 1 then raise exception 'creati % preventivi per lo stesso sopralluogo', n; end if;

  update public.quotes set discount = 50, group_mode = 'room', group_settings = '{"cucina":{"totalOnly":true}}' where id = qa;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a modificare il suo preventivo'; end if;

  begin
    update public.quotes set vat_rate = 15 where id = qa;
    raise exception 'aliquota IVA non prevista accettata';
  exception when check_violation then null;
  end;
  begin
    update public.quotes set group_settings = '[1]' where id = qa;
    raise exception 'group_settings non oggetto accettato';
  exception when check_violation then null;
  end;
  begin
    update public.quotes set owner_id = b where id = qa;
    raise exception 'A ha potuto cambiare il proprietario del preventivo';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.quotes where id = qa;
    raise exception 'delete del preventivo concesso';
  exception when insufficient_privilege then null;
  end;

  -- prezzi del lavoro (2026-12-06)
  update public.quotes set material_markup = 25, hourly_rate = 35, daily_rate = 250, price_rounding = 'ten_cents' where id = qa;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a salvare ricarico, tariffa e arrotondamento'; end if;
  begin
    update public.quotes set price_rounding = 'mezzo' where id = qa;
    raise exception 'arrotondamento non previsto accettato';
  exception when check_violation then null;
  end;
  begin
    update public.quotes set material_markup = -10 where id = qa;
    raise exception 'ricarico negativo accettato';
  exception when check_violation then null;
  end;
  update public.quotes set labor_unit = 'day' where id = qa;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a cambiare l''unita'' della manodopera del preventivo'; end if;
  begin
    update public.quotes set labor_unit = 'mese' where id = qa;
    raise exception 'unita'' della manodopera non prevista accettata';
  exception when check_violation then null;
  end;
  update public.profiles set hourly_rate = 40, daily_rate = 250 where owner_id = a;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a salvare tariffa e unita'''; end if;

  update public.profiles set default_vat_rate = 10, default_conditions = 'Validita'' 30 giorni' where owner_id = a;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a salvare i predefiniti'; end if;

  -- ===== B non vede e non tocca nulla di A =====
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.quotes;
  if n <> 0 then raise exception 'LEAK: B legge % preventivi di A', n; end if;
  update public.quotes set discount = 0 where id = qa;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B modifica il preventivo di A'; end if;
  update public.quotes set material_markup = 0, hourly_rate = 1, daily_rate = 1 where id = qa;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B modifica ricarico o tariffa di A'; end if;
  select count(*) into n from public.profiles where hourly_rate is not null or daily_rate is not null;
  if n <> 0 then raise exception 'LEAK: B legge la tariffa di A'; end if;
  update public.profiles set hourly_rate = 1 where owner_id = a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B modifica la tariffa di A'; end if;
  select count(*) into n from public.profiles where default_conditions is not null;
  if n <> 0 then raise exception 'LEAK: B legge le condizioni di A'; end if;

  -- B non puo' creare un preventivo sul sopralluogo di A
  begin
    insert into public.quotes (inspection_id) values (ia);
    raise exception 'LEAK: B ha creato un preventivo sul sopralluogo di A';
  exception when foreign_key_violation or unique_violation or insufficient_privilege then null;
  end;

  -- ===== anonimo: nessun accesso =====
  reset role;
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin perform 1 from public.quotes; raise exception 'anon legge quotes';
  exception when insufficient_privilege then null; end;
  reset role;
end;
$$;

rollback;
select 'OK' as risultato;
