-- Test anti-leak per inspection_items (documento vivo) e per le nuove colonne di voice_notes.
-- Tutto in una transazione con ROLLBACK: non lascia dati. Torna 'OK' se tutto regge.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.invalid');

do $$
declare
  a constant uuid := '00000000-0000-0000-0000-00000000000a';
  b constant uuid := '00000000-0000-0000-0000-00000000000b';
  ca uuid; sa uuid; ia uuid; na uuid; item1 uuid; item2 uuid;
  n int;
begin
  -- ===== A costruisce sopralluogo, vocale e righe =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  insert into public.clients (name) values ('Cliente A') returning id into ca;
  insert into public.sites (client_id, address) values (ca, 'Via A 1') returning id into sa;
  insert into public.inspections (site_id) values (sa) returning id into ia;
  insert into public.voice_notes (inspection_id, storage_path, mime_type, duration_ms, size_bytes)
    values (ia, a || '/' || ia || '/n1.webm', 'audio/webm', 1000, 10) returning id into na;

  insert into public.inspection_items (inspection_id, zone, title, source_note_id)
    values (ia, 'items', 'Pareti salotto', na) returning id into item1;
  insert into public.inspection_items (inspection_id, zone, title, linked_item_id, blocks_price)
    values (ia, 'tasks', 'Confermare il colore', item1, true) returning id into item2;

  select count(*) into n from public.inspection_items;
  if n <> 2 then raise exception 'A: attese 2 righe, trovate %', n; end if;

  -- A puo' elaborare i propri vocali (stato, trascrizione)
  update public.voice_notes set status = 'transcribing', claimed_at = now() where id = na;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce ad aggiornare lo stato del proprio vocale'; end if;

  -- A non puo' cambiare cio' che non deve
  begin
    update public.inspection_items set owner_id = b where id = item1;
    raise exception 'A ha potuto cambiare owner_id di una riga';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.inspection_items set inspection_id = ia where id = item1;
    raise exception 'A ha potuto cambiare inspection_id di una riga';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.voice_notes set storage_path = 'altro' where id = na;
    raise exception 'A ha potuto cambiare storage_path di un vocale';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.inspection_items where id = item1;
    raise exception 'A ha potuto cancellare una riga';
  exception when insufficient_privilege then null;
  end;

  -- ===== B non vede e non tocca nulla =====
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.inspection_items;
  if n <> 0 then raise exception 'LEAK: B legge % righe del documento', n; end if;

  update public.inspection_items set title = 'hack' where id = item1;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B modifica una riga di A'; end if;

  update public.voice_notes set status = 'error', error = 'hack' where id = na;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B modifica lo stato di un vocale di A'; end if;

  begin
    insert into public.inspection_items (inspection_id, zone, title) values (ia, 'items', 'intruso');
    raise exception 'LEAK: B ha aggiunto una riga al sopralluogo di A';
  exception when foreign_key_violation then null;
  end;

  -- B non puo' collegare una sua riga a una riga di A, ne' citare un vocale di A
  declare ib uuid; sb uuid; cb uuid;
  begin
    insert into public.clients (name) values ('Cliente B') returning id into cb;
    insert into public.sites (client_id, address) values (cb, 'Via B') returning id into sb;
    insert into public.inspections (site_id) values (sb) returning id into ib;
    begin
      insert into public.inspection_items (inspection_id, zone, title, linked_item_id) values (ib, 'tasks', 'x', item1);
      raise exception 'LEAK: B ha collegato una riga a una riga di A';
    exception when foreign_key_violation then null;
    end;
    begin
      insert into public.inspection_items (inspection_id, zone, title, source_note_id) values (ib, 'items', 'x', na);
      raise exception 'LEAK: B ha citato un vocale di A';
    exception when foreign_key_violation then null;
    end;
  end;

  -- ===== anonimo: nessun accesso =====
  reset role;
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin perform 1 from public.inspection_items; raise exception 'anon legge inspection_items';
  exception when insufficient_privilege then null; end;
  reset role;
end;
$$;

rollback;
select 'OK' as risultato;
