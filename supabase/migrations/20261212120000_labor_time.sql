-- Manodopera calcolata: il tempo sta sulle voci, la riga "Manodopera" del preventivo la somma l'app.
--
-- Sulle voci (inspection_items):
--   labor_qty / labor_unit: il tempo di lavoro di quella voce, in ore o giornate. null = non detto;
--     0 = nessuna manodopera (sola fornitura).
--   labor_included: "Fornitura e posa": il tempo e' pagato dentro il prezzo della voce e non entra nella
--     manodopera generale.
--
-- Sul sopralluogo (inspections), la manodopera generale scritta a mano (o detta "per fare tutto"):
--   labor_total_qty + labor_total_unit oppure labor_total_price: il totale che vince sulla somma delle voci.
--   labor_seen_hours / labor_seen_days: le ore e le giornate delle voci quando il totale e' stato scritto,
--     per avvisare quando un vocale ne aggiunge.
-- Tutte le colonne sono nuove e vuote: le righe e i preventivi di prima restano uguali.

alter table public.inspection_items
  add column labor_qty numeric check (labor_qty is null or (labor_qty >= 0 and labor_qty <= 100000)),
  add column labor_unit text check (labor_unit is null or labor_unit in ('ore', 'giornate')),
  add column labor_included boolean not null default false;

alter table public.inspections
  add column labor_total_qty numeric check (labor_total_qty is null or (labor_total_qty >= 0 and labor_total_qty <= 100000)),
  add column labor_total_unit text check (labor_total_unit is null or labor_total_unit in ('ore', 'giornate')),
  add column labor_total_price numeric check (labor_total_price is null or (labor_total_price >= 0 and labor_total_price <= 10000000)),
  add column labor_seen_hours numeric check (labor_seen_hours is null or labor_seen_hours >= 0),
  add column labor_seen_days numeric check (labor_seen_days is null or labor_seen_days >= 0),
  add constraint inspections_labor_total_one check (labor_total_qty is null or labor_total_price is null),
  add constraint inspections_labor_total_unit check (labor_total_qty is null or labor_total_unit is not null);

-- Come le righe "Lavori": a sopralluogo chiuso (preventivo inviato) la manodopera generale non cambia.
create function public.inspections_labor_locked_guard()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.status = 'closed' and new.status = 'closed'
     and (new.labor_total_qty, new.labor_total_unit, new.labor_total_price, new.labor_seen_hours, new.labor_seen_days)
         is distinct from
         (old.labor_total_qty, old.labor_total_unit, old.labor_total_price, old.labor_seen_hours, old.labor_seen_days)
  then
    raise exception 'inspection_locked' using errcode = 'P0001',
      hint = 'Il preventivo e'' bloccato: riapri il sopralluogo per modificarlo.';
  end if;
  return new;
end;
$$;

create trigger inspections_labor_locked_guard
  before update on public.inspections
  for each row execute function public.inspections_labor_locked_guard();

grant update (labor_qty, labor_unit, labor_included) on public.inspection_items to authenticated;
grant update (labor_total_qty, labor_total_unit, labor_total_price, labor_seen_hours, labor_seen_days) on public.inspections to authenticated;
