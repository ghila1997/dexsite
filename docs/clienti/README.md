# Modulo: Clienti e cantieri

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Anagrafica dei clienti (nome, telefono, email, note) e dei loro cantieri (indirizzo). Un cliente ha uno o più cantieri; da un cantiere si avvia un sopralluogo. NON fa: import da rubrica, archivio dei clienti vecchi.

## Interfacce

- **Espone**: pagine `/app/clienti` (elenco), `/app/clienti/nuovo`, `/app/clienti/[id]` (dettaglio con cantieri e sopralluoghi); tabelle `clients` e `sites`.
- **Consuma**: Tenancy (convenzione `owner_id` + RLS), Sopralluogo (`StartInspectionButton` crea un sopralluogo).

## Come funziona

- Tabelle `clients` e `sites` in `supabase/migrations/20261201160000_clients_inspections_audio.sql`. `sites` si lega a `clients` con chiave composita `(client_id, owner_id)`: un utente non può agganciare un cantiere al cliente di un altro.
- Permessi: `select`, `insert` e `delete` sulle proprie righe; `update` solo su `name, phone, email, notes` di `clients` e `address` di `sites`. Eliminare un cliente o un cantiere toglie a cascata cantieri, sopralluoghi, vocali, voci e preventivi.
- Il form (`new-client-form.tsx`) valida con `clientFormSchema` (`schema.ts`: nome e indirizzo obbligatori, email normalizzata, campi vuoti diventano `null`), poi inserisce cliente e primo cantiere dal browser; la RLS protegge i dati.
- Le pagine di elenco e dettaglio sono Server Component dentro `Suspense` e leggono con il client Supabase tipato (`database.types.ts`).

- **Elenco**: ricerca per nome o indirizzo (`?q=`, senza badare a maiuscole e accenti), filtri Tutti / In attesa di risposta (`?filtro=attesa`, clienti con un preventivo inviato), ordine per ultimo sopralluogo (o creazione). Ogni riga: iniziali, primo indirizzo, numero di lavori, importo e stato dell'ultimo preventivo (`modules/clients/summary.ts`, dati da `loadOverview`).
- **Scheda cliente**: in alto indietro e matita "Modifica" (pannello con nome, telefono, email, note). Riquadro con iniziali, contatti e tre cerchi Chiama / WhatsApp / Email (spenti se manca il dato; `modules/clients/contact.ts`). Tre numeri: in attesa (inviati), lavori presi (accettati), preventivi. Note in evidenza. Nel pannello Modifica, in fondo e separato da Salva, «Elimina cliente». Per ogni cantiere «⋯» accanto all'indirizzo (Modifica indirizzo, Elimina cantiere, `site-menu.tsx`), poi i sopralluoghi con importo, stato e situazione ("Inviato 9 giorni fa, nessuna risposta" in rosso), e "Nuovo sopralluogo". Il + verde in basso a destra (sopra la barra) aggiunge un cantiere.
- **Elenco clienti**: il + verde in basso a destra apre "Nuovo cliente".

## Come si prova

1. Su https://cantiere-fawn.vercel.app, dopo l'accesso: "Clienti", il + verde, nome e indirizzo, "Salva cliente".
2. Nel dettaglio compare il cantiere; il + verde ne crea un altro.
3. Nome vuoto o email non valida: messaggio d'errore e nessun salvataggio.

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Tappa 3: chiavi composite, permessi minimi e nessuna cancellazione".

## Trappole note / attenzioni

- Ogni tabella nuova segue la convenzione di [docs/tenancy/README.md](../tenancy/README.md) e ha un test come [supabase/tests/rls_inspections.sql](../../supabase/tests/rls_inspections.sql).
- Eliminare passa sempre da `modules/stato/remove.ts`: prima toglie i file audio su Storage (il database non lo fa da solo), poi le righe. Se i file non si tolgono, non elimina niente. La conferma dice cosa sparisce (cantieri, sopralluoghi, vocali).
- Dopo ogni migrazione che cambia le tabelle rigenerare `src/lib/supabase/database.types.ts`.
- Test: `schema.test.ts` (validazione del form). La parte con il database è coperta dal test SQL e dalla prova manuale.
