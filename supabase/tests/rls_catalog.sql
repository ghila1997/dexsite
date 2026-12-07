-- Test anti-leak per catalog_items, profiles.hourly_cost e prezzi sulle righe.
-- Tutto in una transazione con ROLLBACK: non lascia dati. Torna 'OK' se tutto regge.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.invalid');

do $$
declare
  a constant uuid := '00000000-0000-0000-0000-00000000000a';
  b constant uuid := '00000000-0000-0000-0000-00000000000b';
  cat_a uuid; ca uuid; sa uuid; ia uuid; item_a uuid;
  n int;
begin
  -- ===== A: listino, costo orario, riga abbinata =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  insert into public.catalog_items (name, unit, price, material_cost)
    values ('Presa schuko', 'pz', 55, 8) returning id into cat_a;
  begin
    insert into public.catalog_items (name, price) values ('  presa SCHUKO ', 10);
    raise exception 'doppione nel listino accettato';
  exception when unique_violation then null;
  end;

  update public.profiles set hourly_cost = 30 where owner_id = a;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a salvare il costo orario'; end if;

  insert into public.clients (name) values ('Cliente A') returning id into ca;
  insert into public.sites (client_id, address) values (ca, 'Via A') returning id into sa;
  insert into public.inspections (site_id) values (sa) returning id into ia;
  insert into public.inspection_items (inspection_id, zone, title, catalog_item_id, unit_price)
    values (ia, 'items', 'Presa schuko', cat_a, 55) returning id into item_a;

  -- eliminare una voce di listino non tocca i prezzi gia' copiati
  delete from public.catalog_items where id = cat_a;
  select count(*) into n from public.inspection_items where id = item_a and catalog_item_id is null and unit_price = 55;
  if n <> 1 then raise exception 'eliminando dal listino la riga ha perso il prezzo o il collegamento non e'' stato azzerato'; end if;
  insert into public.catalog_items (name, unit, price) values ('Punto luce', 'pz', 70) returning id into cat_a;

  -- tipo di voce e parole dette: valori ammessi soltanto
  update public.catalog_items set kind = 'material' where id = cat_a;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a cambiare il tipo di una voce'; end if;
  begin
    update public.catalog_items set kind = 'boh' where id = cat_a;
    raise exception 'tipo di voce non valido accettato nel listino';
  exception when check_violation then null;
  end;
  update public.inspection_items set kind = 'expense', spoken_title = 'prese da incasso' where id = item_a;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a cambiare tipo e parole dette di una riga'; end if;
  begin
    update public.inspection_items set kind = 'boh' where id = item_a;
    raise exception 'tipo di voce non valido accettato su una riga';
  exception when check_violation then null;
  end;

  -- materiale compreso: A lo scrive su listino e righe
  update public.catalog_items set included_material = 'pittura lavabile' where id = cat_a;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a scrivere il materiale compreso nel listino'; end if;
  update public.inspection_items set included_material = 'lavabile bianca' where id = item_a;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce a scrivere il materiale compreso su una riga'; end if;
  update public.inspection_items set material_included = true where id = item_a;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'A non riesce ad accendere "con materiale" su una riga'; end if;

  -- ===== B non vede e non tocca nulla di A =====
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.catalog_items;
  if n <> 0 then raise exception 'LEAK: B legge % voci del listino di A', n; end if;
  update public.catalog_items set price = 1 where id = cat_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B modifica il listino di A'; end if;
  delete from public.catalog_items where id = cat_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B cancella dal listino di A'; end if;
  update public.catalog_items set kind = 'expense' where id = cat_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B cambia il tipo nel listino di A'; end if;
  update public.inspection_items set kind = 'work', spoken_title = 'x' where id = item_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B cambia una riga di A'; end if;
  update public.catalog_items set included_material = 'x' where id = cat_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B cambia il materiale compreso nel listino di A'; end if;
  update public.inspection_items set included_material = 'x' where id = item_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B cambia il materiale compreso di una riga di A'; end if;
  update public.inspection_items set material_included = false where id = item_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B cambia "con materiale" di una riga di A'; end if;
  update public.catalog_items set material_included = true where id = cat_a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B cambia "con materiale" nel listino di A'; end if;

  select count(*) into n from public.profiles where hourly_cost is not null;
  if n <> 0 then raise exception 'LEAK: B legge il costo orario di A'; end if;
  update public.profiles set hourly_cost = 1 where owner_id = a;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'LEAK: B modifica il costo orario di A'; end if;

  -- B non puo' agganciare una sua riga al listino di A
  declare cb uuid; sb uuid; ib uuid;
  begin
    insert into public.clients (name) values ('Cliente B') returning id into cb;
    insert into public.sites (client_id, address) values (cb, 'Via B') returning id into sb;
    insert into public.inspections (site_id) values (sb) returning id into ib;
    begin
      insert into public.inspection_items (inspection_id, zone, title, catalog_item_id) values (ib, 'items', 'x', cat_a);
      raise exception 'LEAK: B ha agganciato una riga al listino di A';
    exception when foreign_key_violation then null;
    end;
  end;

  -- ===== anonimo: nessun accesso =====
  reset role;
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin perform 1 from public.catalog_items; raise exception 'anon legge catalog_items';
  exception when insufficient_privilege then null; end;
  reset role;
end;
$$;

rollback;
select 'OK' as risultato;
