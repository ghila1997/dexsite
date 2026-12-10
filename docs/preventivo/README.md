# Modulo: Preventivo

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

Il preventivo di un sopralluogo come lo vedrà il cliente, calcolato dalle righe del documento: come si dividono le righe (nessuna divisione, per ambiente, per categoria) e dove stanno i prezzi (su ogni riga, per gruppo, solo il totale), IVA, sconto, compreso e non compreso, condizioni, avvisi su cosa manca; totali, costi e margine per l'artigiano. Vive nella scheda del sopralluogo: la pagina separata non c'è più (`/app/sopralluoghi/[id]/preventivo` rimanda alla scheda, `next.config.ts`). NON fa: PDF e invio (vedi [Invio](../invio/README.md)), versioni del preventivo, prezzi diversi per una sola bozza (ricarico, tariffe e arrotondamento sono del profilo).

## Interfacce

- **Espone**: tabella `quotes` (una per sopralluogo); in `src/modules/preventivo/`: `build.ts` (`buildClientQuote`, `internalTotals`), `settings.ts` (`PROFILE_PRICING`, `rowToSettings`, `settingsFor`, `newQuoteFields`, `pricesFixed`, `pricingChanged`, `currentPricingPatch`), `ensure.ts` (`ensureQuote`, `PROFILE_QUOTE_DEFAULTS`), `price-view.ts` (`priceView`, `priceViewPatch`), `final-price.ts` (`totalsWith`, `discountForTarget`, `discountFromPct`), `summary.ts` (sintesi delle opzioni e conteggio avvisi); componenti `InternalTotalsCard`, `FinalPriceButton`, `QuoteOptions`, `QuoteWarningsBox`, `RepriceNotice`; trigger `quotes_fix_prices`.
- **Consuma**: Documento sopralluogo (righe), Listino e prezzi (`effectivePrice`, `rowFigures`, `costsOf`), profilo (prezzi e predefiniti, vedi [Profilo](../tu/README.md)), Tenancy.

## Come funziona

- **Nascita** (`ensureQuote`): il preventivo nasce alla prima apertura della scheda, con i predefiniti del profilo copiati (`newQuoteFields`): IVA, condizioni, compreso, non compreso, come vede i prezzi. Da lì in poi questi testi si cambiano nel preventivo e cambiare il profilo non li sposta. Due aperture in contemporanea non ne creano due (`unique` su `inspection_id`, upsert).
- **Prezzi dal profilo finché è in bozza**: ricarico materiali, tariffa a ora e a giornata, arrotondamento di un preventivo in "Bozza" si leggono dal profilo (`rowToSettings(quote, profile)`): cambiarli in Impostazioni › Tariffe e ricarichi cambia subito tutte le bozze.
- **Prezzi fissati quando esce**: quando il preventivo passa a inviato, accettato o rifiutato (dall'invio o a mano da "Stato"), il trigger `quotes_fix_prices` copia i valori del profilo di quel momento nelle colonne `quotes.material_markup`, `hourly_rate`, `daily_rate`, `price_rounding`, e da lì in poi app e statistiche usano quelle (`pricesFixed`). Tornando a "Bozza" segue di nuovo il profilo.
- **Usa i prezzi di oggi** (`RepriceNotice`): su un preventivo inviato, se il listino è cambiato dopo, la scheda lo dice e offre di passare ai prezzi di oggi (con conferma); poi si rimanda al cliente. Sugli accettati non compare: restano i prezzi accettati. Come si calcola il prezzo di ogni riga è nel [README del listino](../listino/README.md).
- **Cosa entra**: solo le Voci con "Compare nel PDF"; le escluse vanno in "Non compreso"; le interne non compaiono mai; una riga a ore o a giornate senza quantità resta fuori finché non la si completa.
- **Righe e prezzi** (`price-view.ts`, `view-choice.tsx`, sui campi `group_mode` e `group_settings`): due scelte indipendenti, in ogni combinazione.
  - *Dividi le righe*: Nessuna; Per ambiente (gruppi dal campo "Stanza o gruppo", senza = "Generale"); Per categoria (`group_mode = 'kind'`: Lavori (tutta la manodopera, a misura e a tempo), Materiali, Spese in quest'ordine, dal tipo della riga, chiavi `tipo:work`, `tipo:material`, `tipo:expense`; le note di una stanza vanno nell'introduzione). "Per ambiente" non si sceglie se nessuna riga ha un ambiente.
  - *Prezzi*: Su ogni riga (ogni gruppo con il suo totale accanto al nome); Per gruppo (solo con le righe divise: il totale di ogni gruppo, e una spunta per gruppo per lasciare i prezzi sulle righe; chiave `*gruppi` = vale anche per i gruppi che arrivano dopo, più le scelte del singolo gruppo); Solo il totale (chiave `*`: righe senza prezzi e, se divise, senza il totale dei gruppi; nel PDF resta solo il totale finale).
  - I preventivi di prima si leggono uguali: "per ambiente" con qualche stanza a solo totale vale "Per gruppo". Le scelte dell'altra divisione restano salvate.
- **Materiale compreso**: una manodopera con "Con materiale" acceso lo porta nella riga per il cliente (`includedMaterial`: il nome, o "" senza nome), in ogni vista. La chiave c'è solo se l'interruttore è acceso: così le copie dei preventivi inviati prima restano uguali e non risultano "Modificato dopo l'invio".
- **Conti**: prezzi IVA esclusa; imponibile = somma delle righe prezzate − sconto (limitato al totale); IVA arrotondata una volta sul totale.
- **Riepilogo economico** (in cima alla scheda, riservato, `internal-totals-card.tsx`): una striscia compatta con l'imponibile ("IVA esclusa"), lo stato ("Bozza" e gli altri) e la riga "Costi … · Margine … · %"; sotto i punti da verificare. Toccandola si apre il pannello: Subtotale, Sconto con la %, Imponibile, IVA, Totale IVA inclusa; poi i costi divisi (Materiali, Manodopera col tuo costo orario, Spese), Costi stimati e Margine lordo; in fondo "Sconto e prezzo finale". Costi e margine (`internalTotals`: materiali = quantità × acquisto, anche il materiale dentro la manodopera a misura; manodopera = ore × costo orario, una giornata = 8 ore; spese = il loro importo). La manodopera a tempo con "Con materiale" conta le ore e il materiale. Il margine si mostra solo se i costi sono tutti noti: con lavoro a tempo senza costo orario, o con voci senza il costo d'acquisto che serve (un materiale senza acquisto, una manodopera "Con materiale" senza quanto spendi di materiale), dice "Margine da completare" e quali voci (le prime tre). La manodopera senza materiale non chiede un costo: il suo prezzo è il lavoro, e il margine comprende la paga del tuo tempo. Un costo scritto 0 vale come noto. Nei costi entrano solo le righe che hanno un prezzo: una voce ancora da prezzare non pesa sul margine.
- **Prezzo finale** (tocco sulla cifra grande, `FinalPriceButton`): si scrive quanto si chiede, IVA esclusa, IVA inclusa o come sconto %; lo sconto in euro si calcola da solo (`discountForTarget`, che con l'IVA inclusa prova ±1-2 centesimi perché il totale torni esatto). Nello stesso foglio l'IVA del lavoro (22, 10, 4, 0) e "Togli lo sconto". Una cifra sopra la somma delle voci non si accetta (lo sconto non diventa un rincaro).
- **Opzioni prima dell'invio** (`QuoteOptions`, dentro il pannello "Invia al cliente", sotto "Prima di inviare, se serve"): come vede i prezzi, compreso e non compreso, condizioni. Ognuna ha "Usa … anche nei prossimi preventivi", che la salva come predefinito del profilo. Salvare rifà il PDF del pannello.
- **Costo d'acquisto obbligatorio** (`needsPurchaseCost`, `isBelowCost` in `prezzi/pricing.ts`; `sendBlockers` in `summary.ts`): il prezzo d'acquisto è il minimo da far pagare. Tra le righe che vanno al cliente (non escluse, non interne), un materiale senza prezzo d'acquisto, una manodopera "Con materiale" senza quanto spendi di materiale, o un prezzo al cliente sotto il costo del materiale (per unità; le spese no) **bloccano l'invio**: nel riquadro del totale c'è "Prima di inviare" in rosso, sempre aperto, con il link a ogni riga; la riga ha l'avviso ("manca il prezzo d'acquisto", "manca quanto spendi di materiale", "sotto il costo"). Il ricarico vuoto vale 0: il materiale si vende al costo; l'arrotondamento non porta mai il prezzo calcolato sotto l'acquisto (per eccesso).
- **Avvisi** ("Da controllare", non bloccano): preventivo vuoto, voci senza prezzo, manca la tariffa a ora/giorno, mancano ore o giornate, attività che bloccano il prezzo, voci interne con prezzo, sconto più alto del totale. Ogni avviso porta alla riga.
- Il cliente non vede mai prezzo d'acquisto, ricarico, costi né margine: la riga per il cliente (`ClientLine`) non contiene quei campi.

Lo stato del preventivo ("Stato": bozza, inviato, accettato, rifiutato) si cambia in cima alla scheda; vedi [Stato, attività e statistiche](../stato/README.md).

## Come si prova

1. Impostazioni › Tariffe e ricarichi: tariffa a ora 40, a giornata 250, costo orario 25, ricarico 20%.
2. Sopralluogo con: una voce con prezzo d'acquisto e quantità, "Tinteggiatura 2 giornate", "Ritocchi" a ore senza quantità, una voce interna con prezzo, una esclusa.
3. Nella scheda: la prima voce vale acquisto + 20%; "Tinteggiatura" vale 500 €; "Ritocchi" è tra gli avvisi e fuori dal totale; la voce interna e l'esclusa non sono nel totale.
4. Tocca la cifra grande, scrivi una cifra più bassa: compare "Sconto x%" e "Totale" scende. Prova con "IVA inclusa": "Totale" è esattamente la cifra scritta.
5. Cambia il ricarico in Impostazioni › Tariffe e ricarichi: la scheda di una bozza cambia subito; quella di un preventivo inviato no, e mostra "Usa i prezzi di oggi".
6. Invia al cliente → "Righe e prezzi" → Per ambiente + Solo il totale: il PDF ha i nomi delle stanze con le loro righe, nessun prezzo e solo il totale in fondo.
7. Test: [supabase/tests/rls_quotes.sql](../../supabase/tests/rls_quotes.sql), deve finire con `OK`.

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Raggruppamento facoltativo e prezzo per gruppo", "Dati strutturati sulle righe, viste scelte dall'utente", le voci del 2026-12-06 sui prezzi, "Revisione della tappa 6…", "Sopralluogo e preventivo in una scheda sola", "Dettaglio dei prezzi" e "Prezzi solo nel profilo, prezzo finale con sconto calcolato" (quest'ultima vale dove le altre si contraddicono).

## Trappole note / attenzioni

- I prezzi si fissano al cambio di stato, non il contenuto: quantità e righe di un preventivo inviato si possono ancora cambiare (la scheda dice "Modificato dopo l'invio"); quello che ha il cliente è in `sent_snapshot`. I prezzi scritti sulle righe sono sempre fissi.
- Permessi di colonna minimi su `quotes`: in inserimento `inspection_id`, `vat_rate`, `conditions`, le due tariffe, `included_notes`, `excluded_notes`, `group_mode`, `group_settings`; niente cancellazione (il preventivo muore con il sopralluogo).
- Test: `build.test.ts` (cosa vede il cliente, conti, gruppi, avvisi, prezzi calcolati, ore e giornate, stessi totali nella scheda), `settings.test.ts`, `price-view.test.ts`, `final-price.test.ts` (sconto da cifra IVA esclusa e inclusa, centesimi), `summary.test.ts`; `rls_quotes.sql` controlla che i prezzi si fissino all'invio, che il listino non li sposti dopo e che un artigiano non prenda i prezzi di un altro.

## Note per il cliente

`buildClientQuote` include le righe Contesto con visibilità "cliente": sotto il titolo dell'ambiente (`group.notes`) oppure in `intro` ("Cosa abbiamo visto"), con il nome della stanza davanti quando non c'è il gruppo. Non cambiano i totali.
