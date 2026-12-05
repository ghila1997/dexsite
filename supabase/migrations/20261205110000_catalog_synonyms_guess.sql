-- Listino come vocabolario: sinonimi imparati, suggerimento di abbinamento, prezzo facoltativo.

-- Sinonimi: i nomi con cui l'artigiano chiama la voce ("faretto" per "Faretto a incasso").
alter table public.catalog_items add column synonyms text[] not null default '{}';
grant update (synonyms) on public.catalog_items to authenticated;

-- Una voce dell'elenco tipo puo' non avere ancora un prezzo ("da prezzare").
alter table public.catalog_items alter column price drop not null;

-- Abbinamento incerto proposto dall'AI: l'utente conferma o scarta con un tocco.
alter table public.inspection_items
  add column catalog_guess_id uuid,
  add constraint inspection_items_catalog_guess_id_owner_id_fkey
    foreign key (catalog_guess_id, owner_id) references public.catalog_items (id, owner_id)
    on delete set null (catalog_guess_id);
grant update (catalog_guess_id) on public.inspection_items to authenticated;
