-- "Con materiale": la manodopera comprende anche il materiale (sulla riga si legge "Manodopera + materiale").
-- included_material resta la nota facoltativa su quale materiale ("lavabile bianca").
-- Le righe e le voci che avevano gia' un materiale scritto lo comprendono.

alter table public.catalog_items add column material_included boolean not null default false;
alter table public.inspection_items add column material_included boolean not null default false;

update public.catalog_items set material_included = true where included_material is not null;
update public.inspection_items set material_included = true where included_material is not null;

grant update (material_included) on public.catalog_items to authenticated;
grant update (material_included) on public.inspection_items to authenticated;
