# Modulo: Preventivo

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Il preventivo di un sopralluogo come lo vedrà il cliente, calcolato dalle righe del documento: gruppi, prezzi, IVA, sconto, note e condizioni, avvisi su cosa manca; i prezzi di quel lavoro (ricarico, tariffe, arrotondamento); totali, costi e margine per l'artigiano, gli stessi nella scheda del sopralluogo. NON fa: PDF e invio (tappa 7), versioni del preventivo, congelamento dei prezzi all'invio (tappa 7).

## Interfacce

- **Espone**: pagina `/app/sopralluoghi/[id]/preventivo`; tabella `quotes` (una per sopralluogo); colonne `profiles.default_vat_rate`, `default_conditions`; logica pura in `src/modules/preventivo/` (`build.ts`: `buildClientQuote`, `internalTotals`; `settings.ts`: `rowToSettings`, `settingsFor`); componenti `QuoteSettingsForm`, `QuotePreview`, `QuoteWarningsBox`, `InternalTotalsCard`.
- **Consuma**: Documento sopralluogo (righe), Listino e prezzi (`effectivePrice`, `rowFigures`, `costsOf`), Tenancy.

## Come funziona

- **Nascita**: il preventivo nasce alla prima apertura della pagina, con IVA, condizioni e le due tariffe copiate dal profilo. Da lì in poi le tariffe si cambiano solo nel preventivo: cambiare il profilo non sposta i preventivi già creati. Due aperture in contemporanea non ne creano due (`unique` su `inspection_id`).
- **Prezzi di questo lavoro**: ricarico materiali in % (vuoto = materiale al costo), tariffa a ora, tariffa a giornata, arrotondamento dei prezzi calcolati (centesimo, 10 centesimi, euro). Come si calcola il prezzo di ogni riga è descritto nel [README del listino](../listino/README.md).
- **Cosa entra**: solo le Voci con "Compare nel PDF"; le escluse vanno in "Non compreso"; le interne non compaiono mai; una riga a ore o a giornate senza quantità resta fuori finché non la si completa.
- **Gruppi**: nessun raggruppamento oppure per stanza o gruppo (il campo "Stanza o gruppo" della riga; senza, "Generale"). Per ogni gruppo si sceglie "solo il totale" (righe elencate senza prezzo).
- **Conti**: prezzi IVA esclusa; imponibile = somma delle righe prezzate − sconto (limitato al totale); IVA arrotondata una volta sul totale.
- **Totali per l'artigiano** (`internalTotals`, riquadro "Solo per te" in cima alla pagina, con il totale in grande): imponibile dopo lo sconto, costi (materiali = quantità × acquisto; manodopera = ore × costo orario, una giornata = 8 ore) e margine. Sono calcolati sulle stesse voci del preventivo e si vedono uguali nella scheda del sopralluogo; prima che il preventivo esista, la scheda usa le impostazioni con cui nascerà. Se c'è lavoro a tempo e manca il costo orario, il margine non si mostra (nessun avviso).
- **Avvisi** ("Da controllare", non bloccano): preventivo vuoto, voci senza prezzo, manca la tariffa a ora/giorno, mancano ore o giornate, attività che bloccano il prezzo, voci interne con prezzo, sconto più alto del totale. Ogni avviso porta alla riga.
- Il cliente non vede mai prezzo d'acquisto, ricarico, costi né margine: la riga per il cliente (`ClientLine`) non contiene quei campi.
- "Usa IVA e condizioni per i prossimi preventivi" salva quei due valori come predefiniti del profilo.

Lo stato del preventivo ("Come va": da preparare, inviato, accettato, perso) si cambia in cima alla pagina; vedi [Stato, attività e statistiche](../stato/README.md).

## Come si prova

1. Profilo (`/app/listino`): tariffa a ora 40, a giornata 250, costo orario 25.
2. Sopralluogo con: una voce con prezzo d'acquisto e quantità, "Tinteggiatura 2 giornate", "Ritocchi" a ore senza quantità, una voce interna con prezzo, una esclusa.
3. Apri il preventivo (icona del documento in alto o accanto a "Registra vocale"): il ricarico cambia il prezzo della prima voce; "Tinteggiatura" vale 500 €; "Ritocchi" è tra gli avvisi e non compare; la voce interna e l'esclusa non sono nel totale.
4. Metti uno sconto: il riquadro "Solo per te" scende dello sconto; torna al sopralluogo: lo stesso numero.
5. Test: [supabase/tests/rls_quotes.sql](../../supabase/tests/rls_quotes.sql), deve finire con `OK` (eseguito il 2026-12-06).

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Raggruppamento facoltativo e prezzo per gruppo", "Dati strutturati sulle righe, viste scelte dall'utente", le voci del 2026-12-06 sui prezzi e "Revisione della tappa 6…", che vale dove le altre si contraddicono.

## Trappole note / attenzioni

- I prezzi calcolati restano vivi (seguono ricarico e tariffe) finché il preventivo non si invia: il congelamento è della tappa 7.
- Permessi di colonna minimi su `quotes`: in inserimento solo `inspection_id`, `vat_rate`, `conditions` e le due tariffe; niente cancellazione (il preventivo muore con il sopralluogo).
- Test: `build.test.ts` (cosa vede il cliente, conti, gruppi, avvisi, prezzi calcolati, ore e giornate, stessi totali nella scheda), `settings.test.ts`.

## Note per il cliente

`buildClientQuote` include le righe Contesto con visibilità "cliente": sotto il titolo dell'ambiente (`group.notes`) oppure in `intro` ("Cosa abbiamo visto"), con il nome della stanza davanti quando non c'è il gruppo. Non cambiano i totali.
