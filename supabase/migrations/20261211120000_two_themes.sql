-- Due temi fissi: Grafite (predefinito) e Chiaro; accento sempre menta.
-- Supera "Nuova interfaccia e aspetto scelto dall'artigiano" (2026-12-06): vedi DECISIONS.md, 2026-12-11.
-- Da applicare insieme al deploy del codice che non legge piu' theme_accent.

-- Chi aveva Ardesia o Notte passa a Grafite.
update public.profiles set theme_bg = 'grafite' where theme_bg not in ('grafite', 'chiaro');

alter table public.profiles drop constraint if exists profiles_theme_bg_check;
alter table public.profiles
  add constraint profiles_theme_bg_check check (theme_bg in ('grafite', 'chiaro'));

-- L'accento non si sceglie piu': la colonna (e il suo permesso) se ne va.
alter table public.profiles drop column theme_accent;
