-- Test anti-leak cross-tenant: clients, sites, inspections, voice_notes, bucket audio.
-- Tutto in una transazione con ROLLBACK: non lascia dati.
-- Fallisce (exception) se un'asserzione non regge; altrimenti torna 'OK'.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.invalid');

do $$
declare
  a constant uuid := '00000000-0000-0000-0000-00000000000a';
  b constant uuid := '00000000-0000-0000-0000-00000000000b';
  ca uuid; sa uuid; ia uuid; na uuid;
  n int;
begin
  -- ===== A costruisce la sua catena =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  insert into public.clients (name) values ('Cliente A') returning id into ca;
  insert into public.sites (client_id, address) values (ca, 'Via A 1') returning id into sa;
  insert into public.inspections (site_id) values (sa) returning id into ia;
  insert into public.voice_notes (inspection_id, storage_path, mime_type, duration_ms, size_bytes)
    values (ia, a || '/' || ia || '/n1.webm', 'audio/webm', 1000, 10) returning id into na;
  insert into storage.objects (bucket_id, name) values ('audio', a || '/' || ia || '/n1.webm');

  select count(*) into n from public.clients;
  if n <> 1 then raise exception 'A: clients attesi 1, trovati %', n; end if;
  select count(*) into n from storage.objects where bucket_id = 'audio';
  if n <> 1 then raise exception 'A: file attesi 1, trovati %', n; end if;

  -- A non puo' toccare cio' che non ha i permessi di toccare
  begin
    update public.clients set owner_id = b where id = ca;
    raise exception 'A ha potuto cambiare owner_id';
  exception when insufficient_privilege then null;
  end;
  -- (Eliminare i propri dati ora si puo': vedi in fondo.)

  -- ===== B non vede e non tocca nulla di A =====
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.clients;
  if n <> 0 then raise exception 'LEAK: B legge % clients', n; end if;
  select count(*) into n from public.sites;
  if n <> 0 then raise exception 'LEAK: B legge % sites', n; end if;
  select count(*) into n from public.inspections;
  if n <> 0 then raise exception 'LEAK: B legge % inspections', n; end if;
  select count(*) into n from public.voice_notes;
  if n <> 0 then raise exception 'LEAK: B legge % voice_notes', n; end if;
  select count(*) into n from storage.objects where bucket_id = 'audio';
  if n <> 0 then raise exception 'LEAK: B vede % file audio', n; end if;

  update public.clients set name = 'hack' where id = ca;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B modifica il cliente di A'; end if;

  update public.inspections set status = 'closed', closed_at = now() where id = ia;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B chiude il sopralluogo di A'; end if;

  begin
    insert into public.sites (client_id, address) values (ca, 'Via B');
    raise exception 'LEAK: B ha agganciato un cantiere al cliente di A';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into public.inspections (site_id) values (sa);
    raise exception 'LEAK: B ha agganciato un sopralluogo al cantiere di A';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into public.voice_notes (inspection_id, storage_path, mime_type, duration_ms, size_bytes)
      values (ia, b || '/x.webm', 'audio/webm', 1, 1);
    raise exception 'LEAK: B ha agganciato un vocale al sopralluogo di A';
  exception when foreign_key_violation or insufficient_privilege then null;
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('audio', a || '/' || ia || '/hack.webm');
    raise exception 'LEAK: B ha scritto nella cartella di A';
  exception when insufficient_privilege then null;
  end;

  -- ===== Registrazione rapida: sopralluogo senza cantiere, assegnabile solo a cantieri propri =====
  insert into public.inspections (id, site_id) values ('00000000-0000-0000-0000-0000000000b1', null);
  begin
    update public.inspections set site_id = sa where id = '00000000-0000-0000-0000-0000000000b1';
    raise exception 'LEAK: B ha assegnato il suo sopralluogo al cantiere di A';
  exception when foreign_key_violation then null;
  end;

  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.inspections set site_id = sa where id = '00000000-0000-0000-0000-0000000000b1';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: A ha modificato il sopralluogo di B'; end if;

  -- ===== A chiude il sopralluogo: poi e' congelato =====
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  update public.inspections set status = 'closed', closed_at = now() where id = ia;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a chiudere il proprio sopralluogo'; end if;

  begin
    insert into public.voice_notes (inspection_id, storage_path, mime_type, duration_ms, size_bytes)
      values (ia, a || '/' || ia || '/n2.webm', 'audio/webm', 1000, 10);
    raise exception 'A ha aggiunto un vocale a un sopralluogo chiuso';
  exception when insufficient_privilege then null;
  end;

  update public.inspections set status = 'open', closed_at = null where id = ia;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'A ha riaperto un sopralluogo chiuso'; end if;

  -- ===== Titolo del lavoro: anche a sopralluogo chiuso, solo con la funzione =====
  begin
    update public.inspections set title = 'x', title_source = 'user' where id = ia;
    raise exception 'A ha scritto il titolo senza la funzione';
  exception when insufficient_privilege then null;
  end;
  if not public.set_inspection_title(ia, 'Rifacimento bagno', 'ai') then raise exception 'A: titolo AI non salvato'; end if;
  if not public.set_inspection_title(ia, 'Bagno e cucina', 'user') then raise exception 'A: titolo a mano non salvato'; end if;
  if public.set_inspection_title(ia, 'Impianto elettrico', 'ai') then raise exception 'L''AI ha sovrascritto il titolo scritto a mano'; end if;
  select count(*) into n from public.inspections where id = ia and title = 'Bagno e cucina' and title_source = 'user';
  if n <> 1 then raise exception 'Titolo a mano perso'; end if;
  begin
    perform public.set_inspection_title(ia, 'x', 'hack');
    raise exception 'Accettata una fonte del titolo non valida';
  exception when check_violation then null;
  end;
  -- Ricerca: ogni parola, in cliente, via, titolo; maiuscole indifferenti; % non e' un jolly
  select count(*) into n from public.search_inspections('cliente BAGNO');
  if n <> 1 then raise exception 'Ricerca: attesi 1 risultati, trovati %', n; end if;
  select count(*) into n from public.search_inspections('via a cucina');
  if n <> 1 then raise exception 'Ricerca per via e titolo: trovati %', n; end if;
  select count(*) into n from public.search_inspections('bagno idraulico');
  if n <> 0 then raise exception 'Ricerca: una parola mancante deve escludere'; end if;
  select count(*) into n from public.search_inspections('%');
  if n <> 0 then raise exception 'Ricerca: %% usato come jolly'; end if;

  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if public.set_inspection_title(ia, 'hack', 'user') then raise exception 'LEAK: B cambia il titolo di A'; end if;
  if public.set_inspection_title(ia, null, null) then raise exception 'LEAK: B cancella il titolo di A'; end if;
  select count(*) into n from public.search_inspections('cliente');
  if n <> 0 then raise exception 'LEAK: B trova % sopralluoghi di A', n; end if;

  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if not public.set_inspection_title(ia, null, null) then raise exception 'A non riesce a togliere il titolo'; end if;
  select count(*) into n from public.inspections where id = ia and title is null and title_source is null;
  if n <> 1 then raise exception 'Titolo non tolto'; end if;

  -- ===== Riaprire: solo con la funzione, solo il proprio =====
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if public.reopen_inspection(ia) then raise exception 'B ha riaperto il sopralluogo di A'; end if;

  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if not public.reopen_inspection(ia) then raise exception 'A non riesce a riaprire il proprio sopralluogo'; end if;

  -- ===== Eliminare: B non tocca niente di A =====
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from public.voice_notes where inspection_id = ia;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'B ha eliminato vocali di A'; end if;
  delete from public.inspections where id = ia;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'B ha eliminato il sopralluogo di A'; end if;
  delete from public.clients where id = ca;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'B ha eliminato il cliente di A'; end if;
  begin
    insert into public.removed_items (owner_id, inspection_id, title_key) values (b, ia, 'items|x');
    raise exception 'B ha scritto una voce eliminata sul sopralluogo di A';
  exception when foreign_key_violation or insufficient_privilege then null;
  end;

  -- ===== A elimina il cliente: va via tutto a cascata =====
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from public.clients where id = ca;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a eliminare il proprio cliente'; end if;
  select count(*) into n from public.inspections where id = ia;
  if n <> 0 then raise exception 'Il sopralluogo e'' rimasto dopo aver eliminato il cliente'; end if;
  select count(*) into n from public.voice_notes where inspection_id = ia;
  if n <> 0 then raise exception 'I vocali sono rimasti dopo aver eliminato il cliente'; end if;

  -- ===== anonimo: nessun accesso =====
  reset role;
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin perform 1 from public.clients; raise exception 'anon legge clients';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.sites; raise exception 'anon legge sites';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.inspections; raise exception 'anon legge inspections';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.voice_notes; raise exception 'anon legge voice_notes';
  exception when insufficient_privilege then null; end;
  begin perform public.search_inspections('a'); raise exception 'anon usa la ricerca';
  exception when insufficient_privilege then null; end;
  begin perform public.set_inspection_title(ia, 'x', 'user'); raise exception 'anon cambia un titolo';
  exception when insufficient_privilege then null; end;
  select count(*) into n from storage.objects where bucket_id = 'audio';
  if n <> 0 then raise exception 'anon vede % file audio', n; end if;
  reset role;
end;
$$;

rollback;
select 'OK' as risultato;
