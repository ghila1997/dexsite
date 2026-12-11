# Testi delle schede negli store (bozza)

Stato: bozza del 2026-12-11, da rivedere con l'utente alla tappa 12. Stesse parole della pagina di presentazione ([docs/sito](../docs/sito/README.md)) e delle ricerche in [sito-seo.md](sito-seo.md). Negli store chi cerca scrive come su Google: "preventivi", "edilizia", "imbianchino".

## App Store (Apple)

- **Nome** (max 30): `Dexsite: preventivi a voce` (26)
- **Sottotitolo** (max 30): `Dal sopralluogo al preventivo` (29)
- **Parole chiave** (max 100, senza spazi e senza ripetere nome e sottotitolo, che Apple conta già): `edilizia,imbianchino,ristrutturazione,cantiere,artigiano,vocale,pdf,listino,edile,cartongesso` (93)
- **Testo promozionale** (max 170, si cambia senza revisione): `Un vocale in cantiere, il preventivo è pronto: righe con i tuoi prezzi e PDF da mandare su WhatsApp. 30 giorni gratis.`
- **Categoria**: Business (seconda: Produttività).

## Google Play

- **Titolo** (max 30): `Dexsite: preventivi a voce`
- **Descrizione breve** (max 80): `Preventivi edili a voce: un vocale in cantiere, il PDF pronto da inviare.` (73)
- **Categoria**: Business.

## Descrizione lunga (uguale per tutti e due)

Scritta per quando ci sono gli abbonamenti; se le app escono prima, le frasi su prova e abbonamento si prendono da `OFFER_COPY.prova` in `apps/web/src/modules/sito/offer.ts`.

Durante il sopralluogo premi il tasto e racconti quello che vedi: misure, lavori, materiali, cose da ricordare. Dexsite trascrive il vocale e lo divide in righe di preventivo, con i prezzi del tuo listino.

Controlli, correggi con un tocco quello che non va e mandi il PDF con il tuo logo su WhatsApp o per email. Al cliente arriva solo quello che hai deciso tu.

Cosa c'è dentro:
• Il tuo listino: prezzi, ricarichi e tariffe orarie sono i tuoi
• Attività con la data: «richiamare per il colore» diventa un promemoria
• Foto del sopralluogo, insieme ai vocali e al preventivo
• Funziona anche senza campo: i vocali partono quando torna la rete
• Il margine sotto gli occhi prima di inviare
• Stesso account dal telefono e dal computer

Per imbianchini, ristrutturatori, cartongessisti, piastrellisti, decoratori, muratori, idraulici, elettricisti, serramentisti e imprese edili.

30 giorni gratis, senza carta. Poi un abbonamento unico, mensile o annuale.

## Immagini (da preparare con l'app vera, tema Grafite)

1. Registrazione con il timer: "Parli in cantiere"
2. Righe con i prezzi: "Righe con i tuoi prezzi"
3. Riepilogo con costi e margine: "Il margine prima di inviare"
4. Pannello Invia con il PDF: "Il PDF pronto da mandare"
5. Home con i lavori: "Tutti i preventivi in un posto"

Formati: iPhone 6,9" (1320×2868) obbligatorio; Google Play almeno 2 schermate del telefono e l'immagine in evidenza 1024×500.

## Da decidere

- Se nella descrizione citare il prezzo (dipende dalla tappa 11).
- Sito di supporto e privacy nella scheda: `https://dexsite.it/supporto` e `https://dexsite.it/privacy` (funzionano solo con la pagina accesa).
