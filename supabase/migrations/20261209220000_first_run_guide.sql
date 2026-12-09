-- Guida al primo accesso (DECISIONS 2026-12-09): a che passo e' l'artigiano e se ha chiuso "Per iniziare".
-- Gli account che esistono gia' non la vedono: per loro e' gia' finita e il riquadro e' chiuso.
alter table public.profiles
  add column guide_step text not null default 'welcome'
    check (guide_step in ('welcome', 'record', 'stop', 'item', 'save', 'preview', 'done', 'finished')),
  add column start_hidden boolean not null default false;

update public.profiles set guide_step = 'finished', start_hidden = true;

-- L'artigiano aggiorna da solo il passo della guida e chiude il riquadro.
grant update (guide_step, start_hidden) on public.profiles to authenticated;
