-- Prezzi fissati quando il preventivo esce da "Da preparare".
-- Finche' e' una bozza, ricarico, tariffe e arrotondamento si leggono dal profilo (Tu › Prezzi).
-- Quando passa a inviato, accettato o perso, i valori del profilo di quel momento si copiano nelle
-- colonne del preventivo (gia' esistenti: material_markup, hourly_rate, daily_rate, price_rounding)
-- e da li' in poi l'app usa quelle: cambiare il listino non sposta i preventivi gia' mandati.
-- Tornando a "Da preparare" il preventivo segue di nuovo il profilo.

create function public.quotes_fix_prices()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  prof record;
begin
  if old.status = 'draft' and new.status <> 'draft' then
    select p.default_markup, p.hourly_rate, p.daily_rate, p.price_rounding
      into prof
      from public.profiles p
      where p.owner_id = new.owner_id;
    -- Senza profilo leggibile restano i valori che c'erano.
    if found then
      new.material_markup := prof.default_markup;
      new.hourly_rate := prof.hourly_rate;
      new.daily_rate := prof.daily_rate;
      new.price_rounding := prof.price_rounding;
    end if;
  end if;
  return new;
end;
$$;

create trigger quotes_fix_prices
  before update of status on public.quotes
  for each row execute function public.quotes_fix_prices();

-- I preventivi gia' usciti da "Da preparare" prendono i prezzi del listino di oggi:
-- sono quelli con cui l'app li ha mostrati da quando i prezzi stanno nel profilo.
update public.quotes q
set material_markup = p.default_markup,
    hourly_rate = p.hourly_rate,
    daily_rate = p.daily_rate,
    price_rounding = p.price_rounding
from public.profiles p
where p.owner_id = q.owner_id
  and q.status <> 'draft';
