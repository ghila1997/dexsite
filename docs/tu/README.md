# Profilo (Impostazioni)

Pagina **Impostazioni** (`/app/tu`), si apre dall'ingranaggio tondo in alto a destra in Home, Attività, Clienti e Listino (`ProfileLink`/`ProfileButton` in `modules/aspetto/profile-button.tsx`). `/app/impostazioni` rimanda qui.

Dall'alto:

- **Riquadro dell'impresa**: logo (o iniziali), nome, P.IVA e indirizzo (o "Aggiungi P.IVA, contatti e logo"), "Modifica". Tocco: **Dati dell'impresa** (`/app/tu/impresa`): nome e cognome dell'artigiano (chiesti in registrazione; il nome va nel saluto in Home; colonne `first_name`, `last_name`), nome dell'impresa, P.IVA, telefono, email, indirizzo (colonne di `profiles`) e logo. Il logo sta nel bucket privato `logos`, cartella `{owner_id}/`, solo PNG/JPG/WEBP fino a 2 MB; a ogni caricamento nome nuovo e vecchi file tolti; si mostra con un indirizzo firmato di un'ora (`modules/tu/server.ts`). Servono al PDF.
- **Abbonamento**: riquadro con lo stato ("Attivo, prossimo addebito il …", "In prova fino al …", in rosso se scaduto o non pagato), porta alla pagina Abbonamento (vedi [docs/abbonamento](../abbonamento/README.md)). Non c'è per gli account gratuiti né con l'abbonamento spento.
- Gruppo **Preventivi**:
  - **Tariffe e ricarichi** (`/app/tu/tariffe`, `LaborRatesForm`): ricarico sui materiali (vuoto = al costo), arrotondamento dei prezzi calcolati (centesimo, 10 centesimi, euro), tariffe a ora e a giornata, costo orario facoltativo. Valgono subito per tutti i preventivi in "Bozza" (quelli usciti tengono i prezzi di quando sono usciti), letti dal profilo a ogni calcolo (colonne `default_markup`, `price_rounding`, `hourly_rate`, `daily_rate`, `hourly_cost`).
  - **Documento PDF** (`/app/tu/documento`, `DefaultsForm`, titolo "Come esce ogni nuovo preventivo"): IVA, righe e prezzi nel PDF (le due scelte del pannello d'invio), compreso, non compreso, condizioni, spazio per la firma nel PDF (acceso di partenza). Si copiano nel preventivo quando nasce; quelli già creati restano come sono (colonne `default_vat_rate`, `default_group_mode`, `default_price_view` (`items`, `groups`, `total`), `default_included_notes`, `default_excluded_notes`, `default_conditions`, `pdf_signature`). Si salvano anche dal pannello d'invio con "Usa … anche nei prossimi preventivi".
  - La vecchia `/app/tu/prezzi` rimanda a Tariffe e ricarichi.
- Gruppo **App**: **Aspetto** (`/app/tu/aspetto`, vedi [docs/aspetto](../aspetto/README.md)), **Statistiche** (`/app/statistiche`, che si apre anche dalla striscia del mese in Home) e **Rivedi la guida** (vedi [docs/guida](../guida/README.md)).
- Gruppo **Aiuto**: **Segnala un problema** e **Proponi un'idea**, che aprono il modulo dei pareri sopra la pagina (vedi [docs/pareri](../pareri/README.md)).
- Gruppo **Account**: l'email di accesso (solo da leggere) e **Esci**.

Codice: `src/modules/tu/` (`business.ts` con `initials` e `parseBusiness`, test inclusi). Migrazioni `profile_business_logo`, `profile_quote_defaults` (che ha copiato nel profilo ricarico e arrotondamento dall'ultimo preventivo di ciascuno).

In fondo: la scritta dexsite, la versione (i primi 7 caratteri del commit del deploy, "di sviluppo" in locale) e i link **Assistenza** (`/supporto`), **Privacy** e **Condizioni**; da quelle pagine Indietro torna alle Impostazioni (`BackButton`, e alla registrazione se aperte da sole).
