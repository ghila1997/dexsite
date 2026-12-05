-- Tappa 5: listino semplice, costo orario, prezzi sulle righe del documento.

-- ===== Listino =====
create table public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  unit text,
  price numeric not null check (price >= 0),
  material_cost numeric check (material_cost >= 0),
  labor_hours numeric check (labor_hours >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);

-- Niente doppioni con lo stesso nome (maiuscole e spazi ai bordi non contano).
create unique index catalog_items_owner_name_idx on public.catalog_items (owner_id, lower(btrim(name)));

create trigger catalog_items_updated_at
  before update on public.catalog_items
  for each row execute function public.set_updated_at();

alter table public.catalog_items enable row level security;

create policy catalog_select_own on public.catalog_items for select to authenticated
  using (owner_id = (select auth.uid()));
create policy catalog_insert_own on public.catalog_items for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy catalog_update_own on public.catalog_items for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy catalog_delete_own on public.catalog_items for delete to authenticated
  using (owner_id = (select auth.uid()));

revoke all on public.catalog_items from anon;
revoke all on public.catalog_items from authenticated;
grant select, insert, delete on public.catalog_items to authenticated;
grant update (name, unit, price, material_cost, labor_hours) on public.catalog_items to authenticated;

-- ===== Costo orario (nel profilo) =====
alter table public.profiles add column hourly_cost numeric check (hourly_cost >= 0);

-- ===== Prezzi sulle righe =====
-- I valori sono COPIATI dal listino: se il listino cambia, il documento no.
alter table public.inspection_items
  add column catalog_item_id uuid,
  add column unit_price numeric check (unit_price >= 0),
  add column material_cost numeric check (material_cost >= 0),
  add column labor_hours numeric check (labor_hours >= 0),
  -- Prezzo detto a voce dall'artigiano: solo un suggerimento, mai applicato da solo.
  add column spoken_price numeric check (spoken_price >= 0),
  add constraint inspection_items_catalog_item_id_owner_id_fkey
    foreign key (catalog_item_id, owner_id) references public.catalog_items (id, owner_id)
    on delete set null (catalog_item_id);

grant update (catalog_item_id, unit_price, material_cost, labor_hours, spoken_price)
  on public.inspection_items to authenticated;
