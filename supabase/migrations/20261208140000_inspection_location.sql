-- Il punto esatto dei lavori, preso dal GPS con "Usa la mia posizione".
-- Il link a Google Maps usa le coordinate quando ci sono (anche senza civico, in campagna), altrimenti l'indirizzo.
-- location_accuracy: precisione della lettura in metri, come la da' il telefono.

alter table public.inspections
  add column lat double precision check (lat is null or lat between -90 and 90),
  add column lng double precision check (lng is null or lng between -180 and 180),
  add column location_accuracy real check (location_accuracy is null or location_accuracy >= 0),
  add constraint inspections_location_pair check ((lat is null) = (lng is null) and (lat is not null or location_accuracy is null));

grant update (lat, lng, location_accuracy) on public.inspections to authenticated;
