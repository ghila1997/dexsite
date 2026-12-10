-- Nome di battesimo dell'artigiano, facoltativo: serve solo al saluto in Home ("Buongiorno, Marco").
alter table public.profiles
  add column first_name text check (first_name is null or char_length(first_name) between 1 and 40);

grant update (first_name) on public.profiles to authenticated;
