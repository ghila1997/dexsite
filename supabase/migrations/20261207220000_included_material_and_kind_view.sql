-- Materiale compreso nella lavorazione e vista "Per tipo" del preventivo.
-- included_material: il materiale che sta dentro il prezzo di una lavorazione ("pittura lavabile bianca").
--   Sulla voce di listino e' il predefinito, copiato sulle righe abbinate che non ne hanno uno detto a voce.
--   Si vede nella scheda e nel PDF ("Materiale compreso: ...").
-- group_mode 'kind': il cliente vede le righe divise in Lavori / Materiali / Manodopera / Spese.

alter table public.catalog_items
  add column included_material text check (included_material is null or char_length(included_material) between 1 and 200);

alter table public.inspection_items
  add column included_material text check (included_material is null or char_length(included_material) between 1 and 200);

grant update (included_material) on public.catalog_items to authenticated;
grant update (included_material) on public.inspection_items to authenticated;

alter table public.quotes drop constraint quotes_group_mode_check;
alter table public.quotes add constraint quotes_group_mode_check check (group_mode in ('none', 'room', 'kind'));

alter table public.profiles drop constraint profiles_default_price_view_check;
alter table public.profiles add constraint profiles_default_price_view_check
  check (default_price_view in ('items', 'room', 'kind', 'total'));
