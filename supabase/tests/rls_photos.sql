-- Test anti-leak per inspection_photos e i file nel bucket "photos".
-- Tutto in una transazione con ROLLBACK: non lascia dati. Torna 'OK' se tutto regge.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.invalid');

do $$
declare
  a constant uuid := '00000000-0000-0000-0000-00000000000a';
  b constant uuid := '00000000-0000-0000-0000-00000000000b';
  ca uuid; sa uuid; ia uuid; ia2 uuid; item_a uuid; item_other uuid;
  pa uuid := gen_random_uuid();
  n int;
begin
  -- ===== A: sopralluogo aperto, una voce, una foto sulla voce =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.clients (name) values ('Cliente A') returning id into ca;
  insert into public.sites (client_id, address) values (ca, 'Via A') returning id into sa;
  insert into public.inspections (site_id) values (sa) returning id into ia;
  insert into public.inspections (site_id) values (sa) returning id into ia2;
  insert into public.inspection_items (inspection_id, zone, title) values (ia, 'items', 'Tapparelle') returning id into item_a;
  insert into public.inspection_items (inspection_id, zone, title) values (ia2, 'items', 'Bagno') returning id into item_other;

  insert into public.inspection_photos (id, inspection_id, item_id, storage_path, size_bytes)
    values (pa, ia, item_a, a || '/' || ia || '/' || pa || '.jpg', 1000);

  -- una voce di un altro sopralluogo non si collega
  begin
    insert into public.inspection_photos (id, inspection_id, item_id, storage_path, size_bytes)
      values (gen_random_uuid(), ia, item_other, 'x/y.jpg', 1);
    raise exception 'foto collegata a una voce di un altro sopralluogo';
  exception when foreign_key_violation then null;
  end;
  begin
    update public.inspection_photos set item_id = item_other where id = pa;
    raise exception 'foto spostata su una voce di un altro sopralluogo';
  exception when foreign_key_violation then null;
  end;
  -- inspection_id e percorso non si cambiano
  begin
    update public.inspection_photos set inspection_id = ia2 where id = pa;
    raise exception 'foto spostata su un altro sopralluogo';
  exception when insufficient_privilege then null;
  end;

  -- spostarla tra le foto del sopralluogo (nessuna voce) si puo'
  update public.inspection_photos set item_id = null where id = pa;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a spostare la propria foto'; end if;
  update public.inspection_photos set item_id = item_a where id = pa;

  -- eliminando la voce la foto resta, senza voce
  delete from public.inspection_items where id = item_a;
  select count(*) into n from public.inspection_photos where id = pa and item_id is null;
  if n <> 1 then raise exception 'eliminando la voce la foto e'' sparita o resta collegata'; end if;

  -- sopralluogo chiuso: niente foto nuove
  update public.inspections set status = 'closed', closed_at = now() where id = ia2;
  begin
    insert into public.inspection_photos (id, inspection_id, storage_path, size_bytes)
      values (gen_random_uuid(), ia2, 'x/z.jpg', 1);
    raise exception 'foto aggiunta a un sopralluogo chiuso';
  exception when insufficient_privilege then null;
  end;

  -- file nel bucket: solo nella propria cartella
  insert into storage.objects (bucket_id, name, owner_id) values ('photos', a || '/' || ia || '/' || pa || '.jpg', a);
  begin
    insert into storage.objects (bucket_id, name, owner_id) values ('photos', b || '/rubata.jpg', a);
    raise exception 'A scrive nella cartella di B';
  exception when insufficient_privilege then null;
  end;

  -- ===== B: non vede, non sposta, non elimina, non aggiunge alle foto di A =====
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.inspection_photos;
  if n <> 0 then raise exception 'B vede le foto di A'; end if;
  select count(*) into n from storage.objects where bucket_id = 'photos';
  if n <> 0 then raise exception 'B vede i file delle foto di A'; end if;
  update public.inspection_photos set item_id = null where id = pa;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'B sposta una foto di A'; end if;
  delete from public.inspection_photos where id = pa;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'B elimina una foto di A'; end if;
  -- Eliminare i file in SQL e' vietato da Supabase (solo dalla Storage API): la policy di delete e' sulla stessa cartella.
  begin
    insert into public.inspection_photos (id, inspection_id, storage_path, size_bytes)
      values (gen_random_uuid(), ia, 'x/b.jpg', 1);
    raise exception 'B aggiunge una foto al sopralluogo di A';
  exception when insufficient_privilege or foreign_key_violation then null;
  end;

  -- ===== anonimo: nessun accesso =====
  reset role;
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin perform 1 from public.inspection_photos; raise exception 'anon legge inspection_photos';
  exception when insufficient_privilege then null; end;
  reset role;
end;
$$;

rollback;
select 'OK' as risultato;
