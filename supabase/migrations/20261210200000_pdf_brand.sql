-- Piè di pagina "Preparato con dexsite" nel PDF del preventivo (2026-12-10): acceso di base, l'artigiano lo
-- spegne in Impostazioni › Documento PDF. Come la firma, si fotografa nel preventivo inviato.
alter table public.profiles
  add column pdf_brand boolean not null default true;

grant update (pdf_brand) on public.profiles to authenticated;
