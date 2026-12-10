# Prima dei pagamenti veri

> Idee e cose da decidere, non ancora decise. Raccolte il 2026-12-08 durante la tappa 8.

## Nome e marchio

- «Cantiere» è il nome provvisorio. L'utente vuole un nome professionale.
- Idee emerse: Capomastro (preferita da Claude), Livella, Rilievo, Computo, Squadra, Piombo, Dettato, Sopralluogo.
- Prima di sceglierlo: controllare i marchi registrati nel settore e il dominio libero. È l'unica cosa costosa da cambiare dopo il lancio.
- Su Stripe nome dell'account, nome pubblico, logo, colori e nome del prodotto si cambiano in qualsiasi momento senza toccare codice o `price_…`.
- Proposta di Claude: scegliere il nome dopo i primi 3-5 artigiani veri, sentendo come descrivono l'app.

## Pagina di presentazione

- Stripe la chiede per attivare i pagamenti veri: cosa si vende e a quanto, contatti, condizioni, privacy, come si disdice o si chiede un rimborso.
- Idea: una pagina nella stessa app, non un sito a parte, scritta col nome definitivo. Serve anche a chi riceve il link da un collega.

## Fattura elettronica

- Stripe manda ricevute e fatture per email ma non il file XML allo SDI.
- Strade: app del marketplace di Stripe (A-Cube, specifica per l'Italia; Billit, Pennylane), collegamento esterno (es. FatturaExpress, circa 39 €/mese, via Fatture in Cloud), oppure integrazione nostra sull'evento `invoice.paid` (sconsigliata per ora).
- Da chiedere al commercialista: codice destinatario (lo chiederemo noi nell'app, insieme a PEC e codice fiscale: vedi tappa 11), codice ATECO e contributi INPS. Regime: forfettario (decisione "Prova gratuita prima della partita IVA, poi forfettario"), quindi niente IVA sui prezzi.

## Forma legale

- Decidere con il commercialista con quale forma si incassa prima di attivare l'account Stripe: cambiarla dopo può voler dire un account Stripe nuovo e spostare gli abbonamenti.
