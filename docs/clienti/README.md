# Modulo: Clienti

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Anagrafica dei clienti: nome, telefono, email, indirizzo del cliente (residenza o sede, con i suggerimenti di Google Maps mentre si scrive; l'indirizzo nella scheda apre Maps), codice fiscale, partita IVA, note. Solo il nome è obbligatorio. Non esistono "cantieri": ogni sopralluogo ha il suo indirizzo dei lavori (vedi [Sopralluogo](../sopralluogo/README.md)), e gli indirizzi già usati con un cliente si ripropongono da soli. NON fa: import da rubrica, archivio dei clienti vecchi, controllo del formato di codice fiscale e partita IVA (anche esteri).

## Interfacce

- **Espone**: pagine `/app/clienti` (elenco), `/app/clienti/nuovo`, `/app/clienti/[id]` (scheda con i sopralluoghi); tabella `clients`; `ClientFields` e `readClientForm` (`client-fields.tsx`, gli stessi campi in Nuovo e Modifica).
- **Consuma**: Tenancy (convenzione `owner_id` + RLS), Sopralluogo (`StartInspectionButton` crea un sopralluogo con l'indirizzo dei lavori; `AddressForm` e i suggerimenti di indirizzo di `modules/stato/client-picker.tsx` e `pick.ts`).

## Come funziona

- Tabella `clients` (`supabase/migrations/20261201160000_clients_inspections_audio.sql`; indirizzo e dati fiscali da `20261208120000_client_details_inspection_address.sql`: `address` fino a 200 caratteri, `tax_code` e `vat_number` fino a 32). `inspections.client_id` si lega a `clients` con chiave composita `(client_id, owner_id)`: un utente non può agganciare un sopralluogo al cliente di un altro.
- Permessi: `select`, `insert` e `delete` sulle proprie righe; `update` solo su `name, phone, email, notes, address, tax_code, vat_number`. Eliminare un cliente toglie a cascata sopralluoghi, vocali, voci e preventivi.
- Il modulo (`client-fields.tsx`) valida con `clientFormSchema` (`schema.ts`: nome obbligatorio, email normalizzata, codice fiscale e partita IVA in maiuscolo senza spazi, campi vuoti diventano `null`) e scrive dal browser; la RLS protegge i dati. Da un sopralluogo "Da assegnare" (`?assegna=<id>`) nome e indirizzo detti nel vocale sono già scritti, e salvando il sopralluogo passa al nuovo cliente con l'indirizzo detto (o, se non detto, quello del cliente).
- **Elenco**: ricerca per nome, indirizzo del cliente o indirizzo di un suo sopralluogo (`?q=`, senza badare a maiuscole e accenti), filtri Tutti / In attesa di risposta (`?filtro=attesa`), ordine per ultimo sopralluogo (o creazione). Ogni riga: iniziali, l'indirizzo dell'ultimo lavoro (o quello del cliente), numero di lavori, importo e stato dell'ultimo preventivo (`summary.ts`, dati da `loadOverview`). Il + verde apre "Nuovo cliente". Dal + della Home (`?sopralluogo=1`) il pulsante diventa "Salva e apri il sopralluogo": salvato il cliente si apre un sopralluogo nuovo all'indirizzo del cliente.
- **Scheda cliente**: in alto indietro e matita "Modifica" (pannello con tutti i campi; in fondo, separato da Salva, «Elimina cliente»). Riquadro con iniziali, contatti, indirizzo, codice fiscale / partita IVA e tre cerchi Chiama / WhatsApp / Email (spenti se manca il dato; `contact.ts`). Tre numeri: in attesa (inviati), lavori presi (accettati), preventivi. Note in evidenza. Poi "Indirizzi dei lavori" (`workAddresses` in `summary.ts`): gli indirizzi dei suoi sopralluoghi, dal più recente, e il suo, senza doppioni (maiuscole, punti e virgole non contano), ognuno con quanti sopralluoghi ci sono stati ("Indirizzo del cliente" per il suo) e "Maps"; non si scrivono a mano, si aggiungono aprendo un sopralluogo in un posto nuovo. Poi "Sopralluoghi": ognuno con indirizzo · giorno · situazione ("Inviato 9 giorni fa, nessuna risposta" in rosso), importo e stato; scorrendo un sopralluogo a sinistra compare "Elimina", che toccato chiede conferma (come in Home); in fondo "Nuovo sopralluogo", che chiede l'indirizzo dei lavori già proposto (l'ultimo usato, altrimenti quello del cliente) con gli altri indirizzi del cliente da toccare.

## Come si prova

1. "Clienti", il + verde: nome, indirizzo, codice fiscale (anche minuscolo e con spazi) → "Salva cliente". Nella scheda il codice fiscale è in maiuscolo.
2. "Nuovo sopralluogo": l'indirizzo è già quello del cliente; cambialo e "Inizia". Torna al cliente e fai un altro "Nuovo sopralluogo": propone l'ultimo indirizzo, e sotto ci sono tutti e due da toccare.
3. Nome vuoto o email non valida: messaggio d'errore e nessun salvataggio.

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Tappa 3: chiavi composite, permessi minimi e nessuna cancellazione" e "2026-12-08 — Niente cantieri: l'indirizzo sta sul sopralluogo".

## Trappole note / attenzioni

- Ogni tabella nuova segue la convenzione di [docs/tenancy/README.md](../tenancy/README.md) e ha un test come [supabase/tests/rls_inspections.sql](../../supabase/tests/rls_inspections.sql).
- Eliminare passa sempre da `modules/stato/remove.ts`: prima toglie audio e foto su Storage (il database non lo fa da solo), poi le righe. Se i file non si tolgono, non elimina niente. La conferma dice cosa sparisce (sopralluoghi, vocali).
- Dopo ogni migrazione che cambia le tabelle rigenerare `src/lib/supabase/database.types.ts`.
- Test: `schema.test.ts` (validazione), `summary.test.ts` (elenco e ricerca). La parte con il database è coperta dal test SQL e dalla prova manuale.
