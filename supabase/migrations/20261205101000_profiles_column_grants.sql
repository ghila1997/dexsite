-- Permessi minimi anche su profiles: modificabili solo i campi dell'utente.
revoke update on public.profiles from authenticated;
grant update (business_name, hourly_cost) on public.profiles to authenticated;
