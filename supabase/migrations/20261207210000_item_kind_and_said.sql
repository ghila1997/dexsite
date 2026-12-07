-- Tipo di voce e parole dette.
-- kind: work = lavorazione (tinteggio al mq, punto luce), material = materiale (pittura, piastrelle),
--   labor = manodopera a ore o a giornate, expense = spese (smaltimento, noleggio, trasferta).
--   Serve a vedere cos'e' una voce e a dividere i costi per il margine.
-- spoken_title: le parole dette quando l'AI ha usato il nome del listino come titolo,
--   cosi' l'artigiano vede se l'abbinamento e' giusto.

alter table public.catalog_items
  add column kind text not null default 'work' check (kind in ('work', 'material', 'labor', 'expense'));

alter table public.inspection_items
  add column kind text check (kind in ('work', 'material', 'labor', 'expense')),
  add column spoken_title text check (spoken_title is null or char_length(spoken_title) between 1 and 200);

-- Dati esistenti: a ore o a giornate senza acquisto = manodopera; solo acquisto = materiale; il resto lavorazione.
update public.catalog_items set kind = case
  when material_cost is null and lower(btrim(coalesce(unit, ''))) in ('ore', 'ora', 'h', 'giornate', 'giornata', 'gg', 'giorni', 'giorno') then 'labor'
  when price is null and material_cost is not null then 'material'
  else 'work' end;

update public.inspection_items set kind = case
  when material_cost is null and lower(btrim(coalesce(unit, ''))) in ('ore', 'ora', 'h', 'giornate', 'giornata', 'gg', 'giorni', 'giorno') then 'labor'
  when unit_price is null and material_cost is not null then 'material'
  else 'work' end
where zone = 'items';

grant update (kind) on public.catalog_items to authenticated;
grant update (kind, spoken_title) on public.inspection_items to authenticated;
