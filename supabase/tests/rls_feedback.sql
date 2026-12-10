-- Test su public.feedback e public.app_errors: ognuno scrive e legge solo i suoi pareri, nessuno li modifica,
-- gli errori si scrivono e basta, i limiti funzionano.
-- Esegue tutto in una transazione e fa ROLLBACK: non lascia dati. Torna 'OK' o solleva un'eccezione.
begin;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.invalid'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.invalid');

do $$
declare
  a constant uuid := '00000000-0000-0000-0000-00000000000a';
  b constant uuid := '00000000-0000-0000-0000-00000000000b';
  n int;
  ok boolean;
begin
  -- B lascia un parere
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.feedback (kind, body) values ('idea', 'idea di B');

  -- A: il proprio parere si scrive, quello di B non si vede
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  insert into public.feedback (kind, body) values ('problem', 'non va');
  select count(*) into n from public.feedback;
  if n <> 1 then raise exception 'A vede % pareri invece di 1', n; end if;

  -- scrivere a nome di un altro: rifiutato
  ok := false;
  begin
    insert into public.feedback (owner_id, kind, body) values (b, 'idea', 'finto');
  exception when insufficient_privilege then ok := true;
  end;
  if not ok then raise exception 'A scrive un parere a nome di B'; end if;

  -- modificare o cancellare: rifiutato
  ok := false;
  begin
    update public.feedback set body = 'cambiato';
  exception when insufficient_privilege then ok := true;
  end;
  if not ok then raise exception 'A modifica un parere'; end if;
  ok := false;
  begin
    delete from public.feedback;
  exception when insufficient_privilege then ok := true;
  end;
  if not ok then raise exception 'A cancella un parere'; end if;

  -- screenshot nella cartella di un altro: rifiutato
  ok := false;
  begin
    insert into public.feedback (kind, body, screenshot_path) values ('problem', 'x', b::text || '/x.jpg');
  exception when check_violation then ok := true;
  end;
  if not ok then raise exception 'A allega uno screenshot nella cartella di B'; end if;

  -- testo vuoto o troppo lungo: rifiutato
  ok := false;
  begin
    insert into public.feedback (kind, body) values ('problem', null);
  exception when check_violation then ok := true;
  end;
  if not ok then raise exception 'segnalazione senza testo accettata'; end if;
  ok := false;
  begin
    insert into public.feedback (kind, body) values ('idea', repeat('x', 2001));
  exception when check_violation then ok := true;
  end;
  if not ok then raise exception 'testo di 2001 caratteri accettato'; end if;

  -- voto: una sola risposta per domanda
  insert into public.feedback (kind, rating, prompt) values ('rating', 1, 'after_3_sent');
  ok := false;
  begin
    insert into public.feedback (kind, rating, prompt) values ('rating', -1, 'after_3_sent');
  exception when unique_violation then ok := true;
  end;
  if not ok then raise exception 'due risposte alla stessa domanda'; end if;

  -- limite di 20 segnalazioni al giorno (1 gia' scritta)
  for i in 1..19 loop
    insert into public.feedback (kind, body) values ('idea', 'idea ' || i);
  end loop;
  ok := false;
  begin
    insert into public.feedback (kind, body) values ('idea', 'la ventunesima');
  exception when raise_exception then ok := true;
  end;
  if not ok then raise exception 'limite giornaliero non applicato'; end if;

  -- errori: si scrivono, non si rileggono
  insert into public.app_errors (source, message, page) values ('script', 'boom', '/app');
  ok := false;
  begin
    select count(*) into n from public.app_errors;
  exception when insufficient_privilege then ok := true;
  end;
  if not ok then raise exception 'A rilegge gli errori'; end if;
  ok := false;
  begin
    insert into public.app_errors (owner_id, source, message) values (b, 'script', 'finto');
  exception when insufficient_privilege then ok := true;
  end;
  if not ok then raise exception 'A scrive un errore a nome di B'; end if;

  -- oltre 100 errori al giorno si scartano in silenzio (1 gia' scritto)
  for i in 1..120 loop
    insert into public.app_errors (source, message) values ('script', 'raffica');
  end loop;
  reset role;
  select count(*) into n from public.app_errors where owner_id = a;
  if n <> 100 then raise exception 'errori salvati: % invece di 100', n; end if;

  raise notice 'OK';
end;
$$;

rollback;
