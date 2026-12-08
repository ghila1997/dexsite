-- Passo 2 di 2: niente piu' cantieri. Si applica dopo il rilascio del codice che usa
-- inspections.client_id/address. Ricopia prima quello che la versione vecchia ha scritto nel frattempo.

update public.inspections i
set client_id = s.client_id, address = coalesce(i.address, left(btrim(s.address), 200))
from public.sites s
where s.id = i.site_id and i.client_id is null;

update public.clients c
set address = left(btrim(s.address), 200)
from (
  select distinct on (client_id) client_id, address
  from public.sites
  order by client_id, created_at
) s
where s.client_id = c.id and c.address is null;

alter table public.inspections drop column site_id;
drop table public.sites;
