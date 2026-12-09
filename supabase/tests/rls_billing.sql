-- Test su public.billing e public.stripe_events: ognuno legge solo il proprio abbonamento e nessuno puo' scriverlo.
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
  -- il trigger crea la riga con la prova di 30 giorni, non gratis
  select count(*) into n from public.billing where owner_id in (a, b) and not free and trial_ends_at > now() + interval '13 days';
  if n <> 2 then raise exception 'trigger: attese 2 righe di prova, trovate %', n; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.billing;
  if n <> 1 then raise exception 'A vede % abbonamenti invece di 1', n; end if;

  -- attivarsi da solo: rifiutato (niente permesso di update)
  ok := false;
  begin
    update public.billing set free = true, status = 'active' where owner_id = a;
  exception when insufficient_privilege then ok := true;
  end;
  if not ok then raise exception 'A riesce a modificare il proprio abbonamento'; end if;

  ok := false;
  begin
    insert into public.billing (owner_id, free) values (gen_random_uuid(), true);
  exception when insufficient_privilege then ok := true;
  end;
  if not ok then raise exception 'A riesce a inserire un abbonamento'; end if;

  ok := false;
  begin
    delete from public.billing where owner_id = a;
  exception when insufficient_privilege then ok := true;
  end;
  if not ok then raise exception 'A riesce a cancellare il proprio abbonamento'; end if;

  ok := false;
  begin
    select count(*) into n from public.stripe_events;
  exception when insufficient_privilege then ok := true;
  end;
  if not ok then raise exception 'A legge gli avvisi di Stripe'; end if;

  reset role;
end;
$$;

select 'OK' as result;
rollback;
