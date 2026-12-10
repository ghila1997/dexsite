-- Dati di fatturazione (chi riceve la fattura dell'abbonamento) e fatture elettroniche emesse.
-- I dati li scrive l'artigiano (sono suoi); le fatture solo il server con la chiave di servizio.

create table public.billing_details (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  -- company: azienda o professionista con partita IVA; person: privato con il solo codice fiscale.
  kind text not null check (kind in ('company', 'person')),
  company_name text check (company_name is null or char_length(company_name) between 1 and 120),
  first_name text check (first_name is null or char_length(first_name) between 1 and 60),
  last_name text check (last_name is null or char_length(last_name) between 1 and 60),
  vat_number text check (vat_number is null or vat_number ~ '^[0-9]{11}$'),
  tax_code text check (tax_code is null or tax_code ~ '^([A-Z0-9]{16}|[0-9]{11})$'),
  address_line text not null check (char_length(address_line) between 1 and 120),
  postal_code text not null check (postal_code ~ '^[0-9]{5}$'),
  city text not null check (char_length(city) between 1 and 80),
  province text not null check (province ~ '^[A-Z]{2}$'),
  sdi_code text check (sdi_code is null or sdi_code ~ '^[A-Z0-9]{7}$'),
  pec text check (pec is null or (char_length(pec) <= 120 and pec ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  updated_at timestamptz not null default now(),
  constraint billing_details_company check (kind <> 'company' or (company_name is not null and vat_number is not null)),
  constraint billing_details_person check (kind <> 'person' or (first_name is not null and last_name is not null and tax_code is not null))
);

alter table public.billing_details enable row level security;

create policy billing_details_select_own on public.billing_details
  for select to authenticated using (owner_id = (select auth.uid()));
create policy billing_details_insert_own on public.billing_details
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy billing_details_update_own on public.billing_details
  for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

revoke all on public.billing_details from anon;
revoke delete, truncate on public.billing_details from authenticated;

-- Una riga per pagamento incassato da Stripe e la sua fattura su Fatture in Cloud.
-- stripe_invoice_id unico: la stessa fattura non si emette mai due volte, anche se l'avviso arriva di nuovo.
create table public.billing_invoices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  stripe_invoice_id text not null unique,
  amount_cents integer not null check (amount_cents >= 0),
  paid_at timestamptz not null,
  -- pending: da emettere; issued: creata su Fatture in Cloud; sent: inviata allo SDI; error: da ritentare.
  status text not null default 'pending' check (status in ('pending', 'issued', 'sent', 'error')),
  fic_document_id bigint,
  fic_number text,
  -- Stato dello SDI come lo da' Fatture in Cloud (es. sent, delivered, rejected, not_delivered).
  sdi_status text,
  pdf_url text,
  error text,
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index billing_invoices_owner on public.billing_invoices (owner_id, paid_at desc);

alter table public.billing_invoices enable row level security;

create policy billing_invoices_select_own on public.billing_invoices
  for select to authenticated using (owner_id = (select auth.uid()));

revoke insert, update, delete, truncate on public.billing_invoices from anon, authenticated;
revoke all on public.billing_invoices from anon;
