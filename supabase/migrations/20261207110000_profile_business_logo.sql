-- Dati dell'impresa (compaiono in cima al preventivo) e logo.
alter table public.profiles
  add column vat_number text check (vat_number is null or char_length(vat_number) <= 20),
  add column phone text check (phone is null or char_length(phone) <= 40),
  add column contact_email text check (contact_email is null or char_length(contact_email) <= 120),
  add column address text check (address is null or char_length(address) <= 200),
  add column logo_path text;

alter table public.profiles add constraint profiles_business_name_len check (business_name is null or char_length(business_name) <= 100);

grant update (business_name, vat_number, phone, contact_email, address, logo_path) on public.profiles to authenticated;

-- Bucket privato dei loghi: {owner_id}/logo.<ext>. Ognuno tocca solo la propria cartella.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', false, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy logos_select_own on storage.objects for select to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy logos_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy logos_update_own on storage.objects for update to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy logos_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select auth.uid())::text);
