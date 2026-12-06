-- Le note (zona context) ora possono comparire nel preventivo se l'artigiano lo sceglie.
-- Quelle gia' esistenti restano private: prima visibility 'pdf' era solo il default della colonna.
update public.inspection_items set visibility = 'internal' where zone = 'context' and visibility = 'pdf';
