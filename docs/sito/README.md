# Modulo: Sito (pagina di presentazione)

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

La pagina pubblica di Dexsite su `dexsite.it`: spiega cosa fa l'app, mostra un telefono con la scheda vera dell'app che passa dal vocale al preventivo inviato, e porta alla prova gratuita (lo store giusto dal telefono, la registrazione dal computer). NON mostra prezzi, non ha account né dati, non raccoglie contatti.

È online su `dexsite.it` dal 2026-12-11; `www.dexsite.it` rimanda a `dexsite.it` (su Vercel). L'app sta su `app.dexsite.it`. Finché le app non sono negli store l'interruttore `STORES_LIVE` in `links.ts` è spento: niente badge e "Prova gratis" porta alla registrazione nel browser da ogni dispositivo.

## Accendere e spegnere

- Da `apps/web`: `bash scripts/sito-online.sh on` (la pagina su `dexsite.it`, `www` che rimanda lì, controllo degli indirizzi) oppure `off` (tutti e due rimandano a `app.dexsite.it`). Oggi è `on`.
- Quando un'app è negli store: id vero dell'App Store in `STORE_LINKS` e store acceso in `STORES_LIVE`; commit e push su `main`. Controlli in [ROADMAP.md](../../ROADMAP.md), "Pagina di presentazione al lancio".

## Interfacce

- **Espone**: la rotta `/sito` (`apps/web/src/app/sito/page.tsx`) con titolo, descrizione, anteprima per i social (`opengraph-image.tsx`) e dati strutturati; la rotta `/sito/demo` (la scena dentro il telefono, `noindex`); `siteRoute()` e `robotsTag()` in `modules/sito/host.ts`, usati da `src/proxy.ts`; `robots.ts` e `sitemap.ts` in `src/app`.
- **Consuma**: classi e formattatori veri dell'app (`globals.css`, `formatEuro`, `quantityLabel`, `pdfFileName`, ...), il marchio (`modules/aspetto/brand`), il tema Grafite (`themeCss`).
- **Indirizzi e numeri in un punto solo**: `modules/sito/links.ts` (dominio, link agli store, badge, giorni di prova, email).

## Come funziona

- **Due indirizzi, un progetto.** Su `dexsite.it` (e `www.`) il proxy mostra `/sito` all'indirizzo `/`; `/sito` rimanda a `/`; privacy, condizioni, assistenza, `robots.txt` e `sitemap.xml` restano sul sito; ogni altra pagina va su `app.dexsite.it` con lo stesso percorso. Su ogni altro indirizzo non cambia niente.
- **Solo dexsite.it su Google.** Ogni risposta che non viene da `dexsite.it` ha l'intestazione `X-Robots-Tag: noindex` (`robotsTag`), quindi `app.dexsite.it` e le anteprime non finiscono nei risultati. La pagina ha l'indirizzo canonico `https://dexsite.it/`.
- **Testi.** Slogan "Un vocale in cantiere. Il preventivo è pronto." (titolo grande, fondo, titolo dell'anteprima social). L'immagine dell'anteprima (`opengraph-image.tsx`) è chiara come il PDF: scritta dexsite (`BrandWordmarkImage` in `modules/aspetto/brand.tsx`), timbro "Pronto in PDF", frase del marchio "Parli in cantiere. Il preventivo è già scritto."; carattere Plus Jakarta Sans letto da `modules/sito/fonts` (licenza OFL). Titolo per Google: "Dexsite · L'app per i preventivi in cantiere, a voce". Sezioni: apertura con telefono, frase sulla sera, Come funziona (3 passi), mestieri che scorrono, Cosa c'è dentro (6), Provalo (niente prezzi), Domande (6), invito finale, fondo.
- **Solo la prova gratuita.** La pagina parla della versione di prova di oggi: "Prova gratis", "Gratis durante la prova. Senza carta, senza impegno.", riquadro Provalo con "Gratis durante la prova" e la promessa di avvisare almeno due settimane prima degli abbonamenti, domanda "Quanto costa?". Niente prezzi, fatture, disdetta o giorni contati. Quando arrivano gli abbonamenti (tappa 11) queste parti si riscrivono.
- **Dati strutturati.** `structured-data.ts` crea impresa, sito, app e domande (schema.org, JSON-LD); le domande sono le stesse della pagina (`FAQ` in `site-page.tsx`). Niente prezzi né valutazioni.
- **Il telefono.** Cornice 9:16 con dentro un iframe di `/sito/demo`, disegnato largo 390 px e rimpicciolito. La pagina madre decide il tempo e lo manda alla scena a ogni fotogramma (`postMessage`, tipo `dexsite-scene`); la sequenza è in `scene.ts` (`TIMELINE`, 17 s a giro): tocco sul microfono, registrazione con le parole che compaiono, trascrizione, tre righe che entrano con il riepilogo che sale, attività, pannello Invia con il PDF, Condividi, stato "Inviato". Le parole durante la registrazione ci sono solo qui: l'app vera mostra il timer e il testo arriva dopo ([DECISIONS.md](../../DECISIONS.md#2026-12-11--niente-parole-scritte-durante-la-registrazione)).
- **Quando parte.** L'iframe si carica solo a pagina caricata, con il telefono a meno di 600 px dallo schermo e il browser libero; compare in dissolvenza. La scena parte quando si vede almeno il 60% del telefono, si ferma sotto, riparte da capo se il telefono esce del tutto. Con "riduci movimento" resta ferma sulle righe pronte.
- **Tema.** Sempre Grafite, anche per chi nell'app usa Chiaro (`lockedTheme`).
- **Prova gratis per dispositivo.** `TrialLink` sceglie dopo l'apertura: iPhone/iPad → App Store, Android → Google Play, computer → `/registrati` (`platform.ts`). Uno store spento in `STORES_LIVE` non compare: il suo badge sparisce, quel telefono va a `/registrati` e i dati per Google non lo citano. Oggi sono spenti tutti e due. Sui telefoni i badge sono comunque nascosti, sul computer si vedono sotto il pulsante. I badge sono quelli ufficiali, presi dai server di Apple e Google.

## Come si prova

1. Anteprima del branch (o `localhost:3000/sito`), dal telefono e dal computer.
2. Scorri fino al telefono: la scena parte solo quando è quasi tutto visibile.
3. Tocca "Prova gratis": dal telefono Android va su Google Play, da iPhone su App Store, dal computer alla registrazione.
4. Test automatici: `host.test.ts`, `platform.test.ts`, `scene.test.ts`, `structured-data.test.ts`.

## Decisioni rilevanti

In [DECISIONS.md](../../DECISIONS.md): "Pagina di presentazione su dexsite.it", "Frase del marchio", "Pagina di presentazione: titolo per Google e indirizzo unico". Piano per farsi trovare: [notes/sito-seo.md](../../notes/sito-seo.md).

## Trappole note / attenzioni

- **Data nella scena.** La data di oggi si legge solo sul telefono (`useSyncExternalStore`): la pagina è statica e una data scritta alla build resterebbe vecchia.
- **Altezza dell'iframe.** Deve restare `position: absolute`, altrimenti la sua altezza allarga la cornice all'infinito.
- **Link all'App Store finto.** L'id in `STORE_LINKS.appStore` è `id0000000000` finché l'app non è pubblicata: va messo prima di accendere `STORES_LIVE.appStore`.
- **Anteprime protette.** Le anteprime di Vercel si aprono solo con l'accesso a Vercel.
- **Scena = app.** Se cambia la grafica della scheda del sopralluogo, la scena la segue da sola perché usa le stesse classi; se cambia il markup (nomi delle classi, struttura del pannello Invia) va aggiornato `demo-app.tsx`.
