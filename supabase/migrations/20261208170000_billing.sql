-- Abbonamento (tappa 8): una riga per account con lo stato copiato da Stripe.
-- L'artigiano la legge e basta: la scrive solo il server (chiave di servizio) quando arriva un avviso di Stripe,
-- cosi' nessuno puo' attivarsi da solo.

create table public.billing (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  -- Prova gratuita senza carta: parte alla registrazione.
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  -- Account che non pagano (il proprietario dell'app, account di prova): si imposta solo a mano.
  free boolean not null default false,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  -- Stato dell'abbonamento come lo da' Stripe (active, trialing, past_due, canceled, unpaid, incomplete...).
  status text,
  cancel_at_period_end boolean not null default false,
  cancel_at timestamptz,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.billing enable row level security;

create policy billing_select_own on public.billing
  for select to authenticated
  using (owner_id = (select auth.uid()));

-- Nessuna policy di scrittura, e niente permessi: anche una policy aggiunta per sbaglio non basterebbe.
revoke insert, update, delete, truncate on public.billing from anon, authenticated;
revoke all on public.billing from anon;

-- Avvisi di Stripe gia' elaborati: lo stesso avviso arrivato due volte si elabora una volta sola.
-- Tabella di sistema, senza owner_id: nessuno la legge dall'app.
create table public.stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

alter table public.stripe_events enable row level security;
revoke all on public.stripe_events from anon, authenticated;

-- Gli account che esistono gia' sono del proprietario dell'app (e di prova): gratis.
insert into public.billing (owner_id, free)
select id, true from auth.users
on conflict (owner_id) do nothing;

-- Ogni nuovo account nasce con la prova gratuita.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  biz text := nullif(left(btrim(coalesce(meta ->> 'business_name', '')), 100), '');
  tel text := nullif(left(btrim(coalesce(meta ->> 'phone', '')), 40), '');
begin
  insert into public.profiles (owner_id, business_name, phone, terms_accepted_at)
  values (
    new.id,
    biz,
    tel,
    case when meta ->> 'terms_accepted' = 'true' then now() end
  );
  insert into public.billing (owner_id) values (new.id);
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
