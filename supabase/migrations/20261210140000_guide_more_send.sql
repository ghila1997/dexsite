-- Guida al primo accesso: due passi nuovi, "altri vocali" (more) dopo Salva e "Invia" (send) dopo Anteprima.
alter table public.profiles drop constraint if exists profiles_guide_step_check;
alter table public.profiles add constraint profiles_guide_step_check
  check (guide_step in ('welcome', 'record', 'stop', 'item', 'save', 'more', 'preview', 'send', 'done', 'finished'));
