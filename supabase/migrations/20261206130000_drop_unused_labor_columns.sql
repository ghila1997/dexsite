-- Pulizia della tappa 6 (decisione 2026-12-06 "Revisione dei prezzi").
-- labor_unit (profili e preventivi): sostituita da due tariffe indipendenti, a ora e a giornata.
-- labor_hours (listino e righe): le "ore per unita'" non si inseriscono piu' e non entrano nei conti.
-- Nessun dato da perdere: al 2026-12-06 tutte le labor_unit valgono 'hour' e nessuna labor_hours e' compilata.
-- DA APPLICARE SOLO DOPO il deploy del codice che non le usa piu' (la versione precedente scrive labor_hours).
-- Con la colonna se ne vanno anche il suo vincolo e i suoi permessi.

alter table public.profiles drop column labor_unit;
alter table public.quotes drop column labor_unit;
alter table public.catalog_items drop column labor_hours;
alter table public.inspection_items drop column labor_hours;
