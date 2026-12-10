-- Divisione delle righe nel PDF separata dai prezzi: il predefinito diventa due scelte.
-- default_group_mode: none | room | kind. default_price_view: items | groups | total
-- ("room" e "kind" di prima diventano divisione + totale di ogni gruppo).
alter table public.profiles
  add column default_group_mode text not null default 'none' check (default_group_mode in ('none', 'room', 'kind'));

update public.profiles
  set default_group_mode = default_price_view, default_price_view = 'groups'
  where default_price_view in ('room', 'kind');

alter table public.profiles drop constraint profiles_default_price_view_check;
alter table public.profiles add constraint profiles_default_price_view_check
  check (default_price_view in ('items', 'groups', 'total'));

grant update (default_group_mode) on public.profiles to authenticated;
