-- Due tariffe indipendenti, a ora e a giornata: la riga prende quella della sua unita' (niente conversioni).
-- Sostituisce la scelta ora/giornata: labor_unit su profiles e quotes resta ma non e' piu' usata dall'app.
-- hourly_cost torna a essere il costo di un'ora (una giornata = 8 ore, solo per il margine).

alter table public.profiles add column daily_rate numeric check (daily_rate >= 0);
grant update (daily_rate) on public.profiles to authenticated;

alter table public.quotes add column daily_rate numeric check (daily_rate >= 0);
grant insert (daily_rate) on public.quotes to authenticated;
grant update (daily_rate) on public.quotes to authenticated;
