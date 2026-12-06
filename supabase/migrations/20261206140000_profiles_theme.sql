-- Tappa 6b "Aspetto e interfaccia" (decisione 2026-12-06 "Nuova interfaccia e aspetto scelto dall'artigiano").
-- Fondo: solo tra quelli pronti. Accento: un nome pronto oppure un colore #rrggbb (minuscolo).
-- Il controllo vive anche qui: un valore strano non arriva mai nella pagina.

alter table public.profiles
  add column theme_bg text not null default 'grafite'
    check (theme_bg in ('grafite', 'ardesia', 'notte', 'chiaro')),
  add column theme_accent text not null default 'menta'
    check (theme_accent in ('arancio', 'menta', 'ciano', 'blu', 'giallo', 'lilla') or theme_accent ~ '^#[0-9a-f]{6}$');

-- I permessi su profiles sono per colonna: senza questa riga il salvataggio non passa.
grant update (theme_bg, theme_accent) on public.profiles to authenticated;
