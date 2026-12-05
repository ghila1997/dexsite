-- Tappa 6: preventivo. Uno per sopralluogo, calcolato dalle righe del documento:
-- qui stanno solo le impostazioni (raggruppamento, IVA, sconto, note, condizioni).
-- Prezzi IVA esclusa.

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  inspection_id uuid not null,
  group_mode text not null default 'none' check (group_mode in ('none', 'room')),
  vat_rate smallint not null default 22 check (vat_rate in (0, 4, 10, 22)),
  -- Sconto in euro, prima dell'IVA.
  discount numeric check (discount >= 0),
  included_notes text,
  excluded_notes text,
  conditions text,
  -- { "<chiave del gruppo>": { "totalOnly": true } }
  group_settings jsonb not null default '{}'::jsonb check (jsonb_typeof(group_settings) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  unique (inspection_id),
  foreign key (inspection_id, owner_id) references public.inspections (id, owner_id) on delete cascade
);

create trigger quotes_updated_at
  before update on public.quotes
  for each row execute function public.set_updated_at();

alter table public.quotes enable row level security;

create policy quotes_select_own on public.quotes for select to authenticated
  using (owner_id = (select auth.uid()));
create policy quotes_insert_own on public.quotes for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy quotes_update_own on public.quotes for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- Permessi minimi: niente delete (il preventivo vive e muore con il sopralluogo).
revoke all on public.quotes from anon;
revoke all on public.quotes from authenticated;
grant select on public.quotes to authenticated;
grant insert (inspection_id, vat_rate, conditions) on public.quotes to authenticated;
grant update (group_mode, vat_rate, discount, included_notes, excluded_notes, conditions, group_settings)
  on public.quotes to authenticated;

-- ===== Predefiniti nel profilo: copiati nel preventivo quando nasce =====
alter table public.profiles
  add column default_vat_rate smallint not null default 22 check (default_vat_rate in (0, 4, 10, 22)),
  add column default_conditions text;

grant update (default_vat_rate, default_conditions) on public.profiles to authenticated;
