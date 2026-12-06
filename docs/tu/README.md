# Tu

Pagina del profilo (`/app/tu`), si apre dal cerchio con le iniziali in alto nella Home. Sostituisce le vecchie Impostazioni (`/app/impostazioni` rimanda qui).

- **La tua impresa** (`/app/tu/impresa`): nome, P.IVA, telefono, email, indirizzo (colonne di `profiles`) e logo. Il logo sta nel bucket privato `logos`, cartella `{owner_id}/`, solo PNG/JPG/WEBP fino a 2 MB; a ogni caricamento nome nuovo e vecchi file tolti; si mostra con un indirizzo firmato di un'ora (`modules/tu/server.ts`). Servono al PDF della tappa 7.
- **Prezzi** (`/app/tu/prezzi`): tariffe a ora e a giornata, costo orario (`LaborRatesForm`, spostato dal Listino) e IVA e condizioni predefinite (`DefaultsForm`), copiate nei nuovi preventivi.
- **Aspetto** (`/app/tu/aspetto`): vedi [docs/aspetto](../aspetto/README.md).
- **Esci**.
- Le statistiche non stanno qui: si aprono dal riquadro del mese in Home.

Codice: `src/modules/tu/` (`business.ts` con `initials` e `parseBusiness`, test inclusi). Migrazione `profile_business_logo`.

Non ancora: "Aiuto e feedback" (manca un contatto da indicare).
