-- Ricarico, arrotondamento e tariffe sono impostazioni del listino (Tu › Prezzi): valgono per tutti i preventivi
-- non ancora inviati. Le colonne material_markup, hourly_rate, daily_rate e price_rounding di quotes restano
-- ma l'app non le usa piu'. Quelli inviati restano com'erano grazie a sent_snapshot.
-- Predefiniti copiati nel preventivo quando nasce: compreso, non compreso, come vede i prezzi. Firma nel PDF.

alter table public.profiles
  add column default_markup numeric check (default_markup >= 0 and default_markup <= 1000),
  add column price_rounding text not null default 'cent' check (price_rounding in ('cent', 'ten_cents', 'euro')),
  add column default_included_notes text,
  add column default_excluded_notes text,
  add column default_price_view text not null default 'items' check (default_price_view in ('items', 'room', 'total')),
  add column pdf_signature boolean not null default true;

grant update (default_markup, price_rounding, default_included_notes, default_excluded_notes, default_price_view, pdf_signature)
  on public.profiles to authenticated;

-- Il preventivo nasce gia' con compreso, non compreso e vista dei prezzi del profilo.
grant insert (included_notes, excluded_notes, group_mode, group_settings) on public.quotes to authenticated;

-- Chi aveva gia' scelto ricarico e arrotondamento su un preventivo non li perde: si prende il piu' recente.
update public.profiles p
set default_markup = q.material_markup, price_rounding = q.price_rounding
from (
  select distinct on (owner_id) owner_id, material_markup, price_rounding
  from public.quotes
  order by owner_id, updated_at desc
) q
where q.owner_id = p.owner_id;
