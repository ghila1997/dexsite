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
  ca uuid; sa uuid; ia uuid; qa uuid; ia2 uuid; qa2 uuid;
  n int; y smallint := extract(year from (now() at time zone 'Europe/Rome'))::smallint;
begin
  -- ===== A: sopralluogo e preventivo =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  insert into public.clients (name) values ('Cliente A') returning id into ca;
  insert into public.sites (client_id, address) values (ca, 'Via A') returning id into sa;
  insert into public.inspections (site_id) values (sa) returning id into ia;
  -- come la pagina del preventivo: nasce con le tariffe copiate dal profilo
  insert into public.quotes (inspection_id, vat_rate, conditions, hourly_rate, daily_rate)
    values (ia, 10, 'Pagamento a 30 giorni', 40, 250) returning id into qa;
  begin
    insert into public.quotes (inspection_id, material_markup) values (ia, 10);
    raise exception 'insert del ricarico concesso (nasce vuoto e si cambia dopo)';
  exception when insufficient_privilege then null;
  end;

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
  update public.profiles set hourly_rate = 40, daily_rate = 250 where owner_id = a;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a salvare le tariffe'; end if;

  update public.profiles set default_vat_rate = 10, default_conditions = 'Validita'' 30 giorni' where owner_id = a;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a salvare i predefiniti'; end if;

  -- ===== Invio (tappa 7): numero progressivo e copia di cio' che e' partito =====
  select r.number into n from public.reserve_quote_number(qa) r;
  if n <> 1 then raise exception 'primo numero dell''anno: atteso 1, ottenuto %', n; end if;
  select r.number into n from public.reserve_quote_number(qa) r;
  if n <> 1 then raise exception 'il numero e'' cambiato al secondo invio (%)', n; end if;
  insert into public.inspections (site_id) values (sa) returning id into ia2;
  insert into public.quotes (inspection_id) values (ia2) returning id into qa2;
  select r.number into n from public.reserve_quote_number(qa2) r;
  if n <> 2 then raise exception 'secondo preventivo: atteso 2, ottenuto %', n; end if;
  select count(*) into n from public.quotes where owner_id = a and number_year = y;
  if n <> 2 then raise exception 'anno del numero sbagliato'; end if;
  begin
    update public.quotes set number = 99 where id = qa;
    raise exception 'A ha potuto scegliere il numero a mano';
  exception when insufficient_privilege then null;
  end;
  update public.profiles set default_markup = 15, price_rounding = 'euro' where owner_id = a;
  update public.quotes set sent_snapshot = '{"v":1}', status = 'sent', sent_at = now() where id = qa;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a salvare la copia inviata'; end if;
  -- uscito da "Da preparare": i prezzi del listino di quel momento si fissano sul preventivo
  select count(*) into n from public.quotes
    where id = qa and material_markup = 15 and price_rounding = 'euro' and hourly_rate = 40 and daily_rate = 250;
  if n <> 1 then raise exception 'prezzi non fissati all''invio'; end if;
  update public.profiles set default_markup = 30, hourly_rate = 45 where owner_id = a;
  update public.quotes set status = 'accepted', decided_at = now() where id = qa;
  select count(*) into n from public.quotes where id = qa and material_markup = 15 and hourly_rate = 40;
  if n <> 1 then raise exception 'il listino ha spostato i prezzi di un preventivo gia'' inviato'; end if;
  update public.profiles set default_markup = 15, hourly_rate = 40 where owner_id = a;
  begin
    update public.quotes set sent_snapshot = '[1]' where id = qa;
    raise exception 'copia inviata non oggetto accettata';
  exception when check_violation then null;
  end;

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

  -- B non vede la copia inviata ne' assegna numeri ai preventivi di A
  update public.quotes set sent_snapshot = '{}' where id = qa;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B modifica la copia inviata di A'; end if;
  begin
    perform public.reserve_quote_number(qa);
    raise exception 'LEAK: B ha numerato il preventivo di A';
  exception when no_data_found then null;
  end;
  -- il contatore di B parte da 1, indipendente da quello di A
  declare cb uuid; sb uuid; ib uuid; qb uuid;
  begin
    insert into public.clients (name) values ('Cliente B') returning id into cb;
    insert into public.sites (client_id, address) values (cb, 'Via B') returning id into sb;
    insert into public.inspections (site_id) values (sb) returning id into ib;
    insert into public.quotes (inspection_id) values (ib) returning id into qb;
    select r.number into n from public.reserve_quote_number(qb) r;
    if n <> 1 then raise exception 'il numero di B non parte da 1 (%)', n; end if;
    -- inviando, B fissa i prezzi del suo listino (vuoto), mai quelli di A
    update public.quotes set status = 'sent', sent_at = now() where id = qb;
    select count(*) into n from public.quotes where id = qb and hourly_rate is null and material_markup is null;
    if n <> 1 then raise exception 'LEAK: il preventivo di B ha preso i prezzi di A'; end if;
  end;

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
  begin perform public.reserve_quote_number(qa); raise exception 'anon usa reserve_quote_number';
  exception when insufficient_privilege then null; end;
  reset role;
end;
$$;

rollback;
select 'OK' as risultato;
