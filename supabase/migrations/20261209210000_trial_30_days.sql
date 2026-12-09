-- La prova gratuita dei nuovi account passa da 14 a 30 giorni (DECISIONS 2026-12-09).
-- Chi e' gia' in prova tiene la sua scadenza.
alter table public.billing alter column trial_ends_at set default (now() + interval '30 days');
