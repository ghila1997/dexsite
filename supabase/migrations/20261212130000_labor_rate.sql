-- Tariffa della posa per singola riga.
--
-- labor_rate: la tariffa a ora del tempo di quella riga quando la posa e' inclusa nel suo prezzo
--   ("Fornitura e posa in opera", labor_included). null = la tariffa oraria delle impostazioni.
--   Non vale per il tempo che va nella riga Manodopera, che usa sempre la tariffa delle impostazioni.
-- Colonna nuova e vuota: le righe di prima restano uguali. A sopralluogo chiuso la blocca gia'
-- items_locked_guard (tutte le colonne di inspection_items).

alter table public.inspection_items
  add column labor_rate numeric check (labor_rate is null or (labor_rate >= 0 and labor_rate <= 100000));

grant update (labor_rate) on public.inspection_items to authenticated;
