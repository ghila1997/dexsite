-- Difesa in profondita': oltre alla RLS, togliamo i permessi che non servono.
revoke all on public.profiles from anon;
revoke insert, delete, truncate, references, trigger on public.profiles from authenticated;
-- Restano per authenticated: select e update (filtrati dalla RLS).
