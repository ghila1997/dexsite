-- Il titolo si cambia anche a sopralluogo chiuso (l'AI lo scrive proprio alla chiusura),
-- ma la policy di update vale solo per i sopralluoghi aperti. Quindi il titolo passa da
-- una funzione: solo il proprio sopralluogo, solo il titolo, e l'AI non sovrascrive mai
-- un titolo scritto a mano.

revoke update (title, title_source) on public.inspections from authenticated;

create function public.set_inspection_title(p_id uuid, p_title text, p_source text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with r as (
    update public.inspections
       set title = case when p_source is null then null else p_title end,
           title_source = p_source
     where id = p_id
       and owner_id = (select auth.uid())
       and (p_source is distinct from 'ai' or title_source is distinct from 'user')
    returning 1
  )
  select exists (select 1 from r);
$$;

revoke all on function public.set_inspection_title(uuid, text, text) from public, anon;
grant execute on function public.set_inspection_title(uuid, text, text) to authenticated;
