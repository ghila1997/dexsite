-- Tappa 6, prezzi (decisioni 2026-12-06): tariffa al cliente a ora o a giornata, ricarico materiali,
-- arrotondamento dei prezzi calcolati. Nessuna colonna nuova sulle righe: il prezzo calcolato non si salva.

-- ===== Profilo: tariffa predefinita e unita' della manodopera =====
alter table public.profiles
  add column hourly_rate numeric check (hourly_rate >= 0),
  add column labor_unit text not null default 'hour' check (labor_unit in ('hour', 'day'));

-- hourly_cost resta il costo per unita' di manodopera (ora o giornata, secondo labor_unit).
grant update (hourly_rate, labor_unit) on public.profiles to authenticated;

-- ===== Preventivo: valori di questo lavoro (tariffa e unita' copiate dal profilo alla nascita) =====
alter table public.quotes
  add column material_markup numeric check (material_markup >= 0 and material_markup <= 1000),
  add column hourly_rate numeric check (hourly_rate >= 0),
  add column labor_unit text not null default 'hour' check (labor_unit in ('hour', 'day')),
  add column price_rounding text not null default 'cent' check (price_rounding in ('cent', 'ten_cents', 'euro'));

-- I permessi di colonna si sommano a quelli gia' dati. labor_unit non si cambia dopo la nascita.
grant insert (hourly_rate, labor_unit) on public.quotes to authenticated;
grant update (material_markup, hourly_rate, price_rounding) on public.quotes to authenticated;
