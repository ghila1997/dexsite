-- Stato del preventivo: serve a sapere come va il lavoro (da preparare, inviato, accettato, perso).
-- Solo colonne nuove con valori predefiniti: i preventivi esistenti restano "da preparare".

alter table public.quotes
  add column status text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'lost')),
  add column sent_at timestamptz,
  add column decided_at timestamptz,
  add column lost_reason text check (lost_reason in ('price', 'time', 'no_reply', 'postponed', 'other')),
  -- Il motivo ha senso solo per un preventivo perso.
  add constraint quotes_lost_reason_only_when_lost check (status = 'lost' or lost_reason is null);

-- I permessi di colonna si sommano a quelli gia' dati.
grant update (status, sent_at, decided_at, lost_reason) on public.quotes to authenticated;
