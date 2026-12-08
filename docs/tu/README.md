# Profilo

Pagina del profilo (`/app/tu`), si apre dal tasto tondo con le iniziali dell'impresa, in alto a destra in Home, Attività, Clienti e Listino (`ProfileLink`/`ProfileButton` in `modules/aspetto/profile-button.tsx`). Sostituisce le vecchie Impostazioni (`/app/impostazioni` rimanda qui).

- **Dati dell'impresa** (`/app/tu/impresa`): nome, P.IVA, telefono, email, indirizzo (colonne di `profiles`) e logo. Il logo sta nel bucket privato `logos`, cartella `{owner_id}/`, solo PNG/JPG/WEBP fino a 2 MB; a ogni caricamento nome nuovo e vecchi file tolti; si mostra con un indirizzo firmato di un'ora (`modules/tu/server.ts`). Servono al PDF della tappa 7.
- **Prezzi** (`/app/tu/prezzi`), due riquadri:
  - **Prezzi** (`LaborRatesForm`): ricarico sui materiali (vuoto = al costo), arrotondamento dei prezzi calcolati (centesimo, 10 centesimi, euro), tariffe a ora e a giornata, costo orario facoltativo. Valgono subito per tutti i preventivi in "Bozza" (quelli usciti tengono i prezzi di quando sono usciti), letti dal profilo a ogni calcolo (colonne `default_markup`, `price_rounding`, `hourly_rate`, `daily_rate`, `hourly_cost`).
  - **Impostazioni predefinite del preventivo** (`DefaultsForm`): IVA, dettaglio dei prezzi nel PDF, compreso, non compreso, condizioni, spazio per la firma nel PDF (acceso di partenza). Si copiano nel preventivo quando nasce; quelli già creati restano come sono (colonne `default_vat_rate`, `default_price_view`, `default_included_notes`, `default_excluded_notes`, `default_conditions`, `pdf_signature`). Si salvano anche dal pannello d'invio con "Usa … anche nei prossimi preventivi".
- **Aspetto** (`/app/tu/aspetto`): vedi [docs/aspetto](../aspetto/README.md).
- **Esci**.
- Le statistiche non stanno qui: si aprono dalla striscia del mese in Home.

Codice: `src/modules/tu/` (`business.ts` con `initials` e `parseBusiness`, test inclusi). Migrazioni `profile_business_logo`, `profile_quote_defaults` (che ha copiato nel profilo ricarico e arrotondamento dall'ultimo preventivo di ciascuno).

Non ancora: "Aiuto e feedback" (manca un contatto da indicare).
