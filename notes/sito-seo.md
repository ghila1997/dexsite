# Farsi trovare su Google (pagina di presentazione)

Stato: ricerca del 2026-12-11, da rifare con dati veri dopo il lancio. Niente strumento a pagamento collegato: i volumi sono **stime** dai risultati di ricerca, non numeri. Con Search Console (dopo il lancio) o Ahrefs/Semrush si sostituiscono con numeri veri.

## Cosa c'è già sulla pagina

- Titolo "Dexsite · L'app per i preventivi in cantiere, a voce" e descrizione con mestieri e prova gratuita.
- Dati strutturati (impresa, app, domande) in `apps/web/src/modules/sito/structured-data.ts`.
- `noindex` su ogni indirizzo che non è dexsite.it (`robotsTag` in `host.ts`).
- Il telefono della scena si carica dopo la pagina, quando è vicino: non pesa sull'apertura.

## Cosa si vede cercando oggi

Per "app preventivi imbianchino", "app preventivi edilizia", "programma preventivi edili" Google mostra soprattutto:
siti che mettono in contatto clienti e artigiani (Cronoshare, Instapro, PreventivApp), elenchi generici (Capterra, ClickUp, Aranzulla),
gestionali grandi da ufficio (TeamSystem Construction, Soluzione edile, Ediliaweb) e qualche app piccola senza recensioni.
**Nessuna app italiana fatta per il preventivo dal telefono in cantiere si prende queste ricerche**: è lo spazio libero.

Chi fa cose vicine a Dexsite: Plancraft (tedesco, preventivi anche da descrizione), PrevAI (preventivi da descrizione a parole), PraticheAI (dal vocale al giornale dei lavori, non preventivi), magicplan (rilievo stanze), Houzz Pro (inglese, USA).

## Parole da puntare

| Ricerca | Concorrenza | Per noi | Dove |
|---|---|---|---|
| app preventivi edili / edilizia | media | alta | pagina principale |
| app per fare preventivi | media | alta | pagina principale |
| programma preventivi edili artigiani | alta (gestionali) | media | pagina principale |
| app preventivi imbianchino / tinteggiatura | bassa | alta | pagina per mestiere |
| preventivo ristrutturazione app | media | alta | pagina per mestiere |
| app preventivi cartongesso / piastrellista / idraulico / elettricista | bassa | alta | pagine per mestiere |
| preventivo dal telefono / da smartphone | bassa | alta | pagina principale, domande |
| preventivo con vocale / a voce / dettato | molto bassa | altissima (solo noi) | pagina principale |
| preventivo in PDF da mandare su WhatsApp | bassa | alta | domande |
| come fare un preventivo da imbianchino | media, informativa | media | guida |
| modello preventivo imbianchino / ristrutturazione | media, informativa | media | guida con modello in PDF |
| quanto costa imbiancare al mq | alta, del cliente | bassa | no: cerca il cliente, non l'artigiano |

## Prossimi passi (dopo il lancio, in ordine)

1. ~~Al lancio: togliere il rimando dexsite.it → app, registrare il sito su Google Search Console e Bing Webmaster, inviare la sitemap~~ fatto il 2026-12-11. Controllare verso il 2026-12-18 cosa è indicizzato.
2. **Pagine per mestiere** (`/imbianchini`, `/ristrutturazioni`, `/cartongesso`, ...): stessa struttura, esempio di vocale e di righe di quel mestiere, domande di quel mestiere. Testo vero e diverso per ognuna, mai copie con il nome cambiato (Google le scarta).
3. **Due guide utili** che portano link: "Come fare un preventivo da imbianchino" e "Modello di preventivo per ristrutturazione (PDF)". Sono ricerche che fa l'artigiano prima di cercare un'app.
4. **Schede negli store** (App Store e Google Play): titolo e sottotitolo con "preventivi edili", sono ricerche anche lì. Le recensioni contano più del sito.
5. **Link da fuori**: associazioni di categoria (CNA, Confartigianato), gruppi Facebook di imbianchini, riviste di settore (Infobuild, Ediltecnico pubblicano su AI e preventivi).
6. Badge degli store sul nostro server invece che da Apple e Google (serve l'ok per scaricarli).
