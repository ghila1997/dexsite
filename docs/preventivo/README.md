# Modulo: Preventivo

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Il preventivo di un sopralluogo come lo vedrà il cliente, calcolato dalle righe del documento: come si vedono i prezzi (voce per voce, per stanza, solo il totale), IVA, sconto, compreso e non compreso, condizioni, avvisi su cosa manca; totali, costi e margine per l'artigiano. Vive nella scheda del sopralluogo: la pagina separata non c'è più (`/app/sopralluoghi/[id]/preventivo` rimanda alla scheda, `next.config.ts`). NON fa: PDF e invio (vedi [Invio](../invio/README.md)), versioni del preventivo, prezzi diversi per un solo lavoro (ricarico, tariffe e arrotondamento sono del profilo).

## Interfacce

- **Espone**: tabella `quotes` (una per sopralluogo); in `src/modules/preventivo/`: `build.ts` (`buildClientQuote`, `internalTotals`), `settings.ts` (`PROFILE_PRICING`, `rowToSettings`, `settingsFor`, `newQuoteFields`), `ensure.ts` (`ensureQuote`, `PROFILE_QUOTE_DEFAULTS`), `price-view.ts` (`priceView`, `priceViewPatch`), `final-price.ts` (`totalsWith`, `discountForTarget`, `discountFromPct`), `summary.ts` (sintesi delle opzioni e conteggio avvisi); componenti `InternalTotalsCard`, `FinalPriceButton`, `QuoteOptions`, `QuoteWarningsBox`.
- **Consuma**: Documento sopralluogo (righe), Listino e prezzi (`effectivePrice`, `rowFigures`, `costsOf`), profilo (prezzi e predefiniti, vedi [Tu](../tu/README.md)), Tenancy.

## Come funziona

- **Nascita** (`ensureQuote`): il preventivo nasce alla prima apertura della scheda, con i predefiniti del profilo copiati (`newQuoteFields`): IVA, condizioni, compreso, non compreso, come vede i prezzi. Da lì in poi questi testi si cambiano nel preventivo e cambiare il profilo non li sposta. Due aperture in contemporanea non ne creano due (`unique` su `inspection_id`, upsert).
- **Prezzi vivi dal profilo**: ricarico materiali, tariffa a ora e a giornata, arrotondamento si leggono sempre dal profilo (`rowToSettings(quote, profile)`), mai dal preventivo. Cambiarli in Tu › Prezzi cambia subito tutti i preventivi, anche quelli già inviati: il cliente ha comunque in mano la copia partita (`sent_snapshot`) e la scheda mostra "Modificato dopo l'invio". Le colonne `quotes.material_markup`, `hourly_rate`, `daily_rate`, `price_rounding` restano nel database ma non si usano. Come si calcola il prezzo di ogni riga è nel [README del listino](../listino/README.md).
- **Cosa entra**: solo le Voci con "Compare nel PDF"; le escluse vanno in "Non compreso"; le interne non compaiono mai; una riga a ore o a giornate senza quantità resta fuori finché non la si completa.
- **Come vede i prezzi il cliente** (`price-view.ts`, sui campi `group_mode` e `group_settings`): Voce per voce; Per stanza (gruppi dal campo "Stanza o gruppo", senza = "Generale"; per ogni stanza la spunta "solo il totale"); Solo il totale (righe elencate senza prezzo, chiave `*` in `group_settings`).
- **Conti**: prezzi IVA esclusa; imponibile = somma delle righe prezzate − sconto (limitato al totale); IVA arrotondata una volta sul totale.
- **Riquadro del totale** (in cima alla scheda, "solo per te"): la cifra grande è l'imponibile ("Al cliente, IVA esclusa"); sotto Voci, Sconto con la %, IVA, "Paga {cliente}" (totale IVA inclusa), poi costi e margine (`internalTotals`: materiali = quantità × acquisto; manodopera = ore × costo orario, una giornata = 8 ore). Se c'è lavoro a tempo e manca il costo orario, il margine non si mostra.
- **Prezzo finale** (tocco sulla cifra grande, `FinalPriceButton`): si scrive quanto si chiede, IVA esclusa, IVA inclusa o come sconto %; lo sconto in euro si calcola da solo (`discountForTarget`, che con l'IVA inclusa prova ±1-2 centesimi perché il totale torni esatto). Nello stesso foglio l'IVA del lavoro (22, 10, 4, 0) e "Togli lo sconto". Una cifra sopra la somma delle voci non si accetta (lo sconto non diventa un rincaro).
- **Opzioni prima dell'invio** (`QuoteOptions`, dentro il pannello "Invia al cliente", sotto "Prima di inviare, se serve"): come vede i prezzi, compreso e non compreso, condizioni. Ognuna ha "Usa … anche nei prossimi preventivi", che la salva come predefinito del profilo. Salvare rifà il PDF del pannello.
- **Avvisi** ("Da controllare", non bloccano): preventivo vuoto, voci senza prezzo, manca la tariffa a ora/giorno, mancano ore o giornate, attività che bloccano il prezzo, voci interne con prezzo, sconto più alto del totale. Ogni avviso porta alla riga.
- Il cliente non vede mai prezzo d'acquisto, ricarico, costi né margine: la riga per il cliente (`ClientLine`) non contiene quei campi.

Lo stato del preventivo ("Come va": da preparare, inviato, accettato, perso) si cambia in cima alla scheda; vedi [Stato, attività e statistiche](../stato/README.md).

## Come si prova

1. Tu › Prezzi: tariffa a ora 40, a giornata 250, costo orario 25, ricarico 20%.
2. Sopralluogo con: una voce con prezzo d'acquisto e quantità, "Tinteggiatura 2 giornate", "Ritocchi" a ore senza quantità, una voce interna con prezzo, una esclusa.
3. Nella scheda: la prima voce vale acquisto + 20%; "Tinteggiatura" vale 500 €; "Ritocchi" è tra gli avvisi e fuori dal totale; la voce interna e l'esclusa non sono nel totale.
4. Tocca la cifra grande, scrivi una cifra più bassa: compare "Sconto x%" e "Paga …" scende. Prova con "IVA inclusa": "Paga …" è esattamente la cifra scritta.
5. Cambia il ricarico in Tu › Prezzi: la scheda cambia subito.
6. Invia al cliente → "Prima di inviare, se serve" → "Solo il totale": il PDF del pannello si rifà senza prezzi sulle righe.
7. Test: [supabase/tests/rls_quotes.sql](../../supabase/tests/rls_quotes.sql), deve finire con `OK`.

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Raggruppamento facoltativo e prezzo per gruppo", "Dati strutturati sulle righe, viste scelte dall'utente", le voci del 2026-12-06 sui prezzi, "Revisione della tappa 6…", "Sopralluogo e preventivo in una scheda sola", "Come vede i prezzi il cliente" e "Prezzi solo nel profilo, prezzo finale con sconto calcolato" (quest'ultima vale dove le altre si contraddicono).

## Trappole note / attenzioni

- I prezzi calcolati sono vivi anche dopo l'invio: i numeri in app (e nelle statistiche) di un preventivo inviato o accettato seguono il ricarico e le tariffe di oggi; quello che ha il cliente è in `sent_snapshot`. I prezzi scritti sulle righe sono fissi.
- Permessi di colonna minimi su `quotes`: in inserimento `inspection_id`, `vat_rate`, `conditions`, le due tariffe, `included_notes`, `excluded_notes`, `group_mode`, `group_settings`; niente cancellazione (il preventivo muore con il sopralluogo).
- Test: `build.test.ts` (cosa vede il cliente, conti, gruppi, avvisi, prezzi calcolati, ore e giornate, stessi totali nella scheda), `settings.test.ts`, `price-view.test.ts`, `final-price.test.ts` (sconto da cifra IVA esclusa e inclusa, centesimi), `summary.test.ts`.

## Note per il cliente

`buildClientQuote` include le righe Contesto con visibilità "cliente": sotto il titolo dell'ambiente (`group.notes`) oppure in `intro` ("Cosa abbiamo visto"), con il nome della stanza davanti quando non c'è il gruppo. Non cambiano i totali.
