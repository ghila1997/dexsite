# Modulo: Aspetto

> Descrive lo stato attuale del modulo, com'è davvero. Si aggiorna insieme al codice.

## Responsabilità

I colori, il font, le icone e la disposizione comune delle schermate, più l'aspetto scelto da ogni artigiano: fondo (Grafite, Ardesia, Notte, Chiaro) e accento (Menta, Arancio, Ciano, Blu, Giallo, Lilla oppure "Il tuo colore"). Predefinito: Grafite + Menta. NON fa: logo e colore dell'impresa nel PDF; il foglio del preventivo per il cliente resta sempre bianco.

## Interfacce

- **Espone**: pagina `/app/tu/aspetto`; colonne `profiles.theme_bg`, `profiles.theme_accent`; in `src/modules/aspetto/`: `theme.ts` (`resolveTheme`, `themeCss`, `parseBg`, `parseAccent`, `DEFAULT_THEME`), `ThemeStyle` (applica l'aspetto nel layout `/app`), `ThemeSync`, `boot.ts` (script di avvio), `AppearanceForm`, `BottomNav`, `Icon`, `Sheet` (pannello dal basso condiviso), `ChoicePop` (scelta che si apre dal pulsante; posizione calcolata da `placePop` in `pop-place.ts`), `PageSkeleton`, `BackButton`, `NavTracker`.
- **Consuma**: Tenancy (il profilo con RLS e permessi per colonna).

## Come funziona

- **Un solo posto per i colori**: `theme.ts` calcola tutte le variabili (`--bg`, `--tile`, `--hero`, `--tile2`, `--line`, `--ink`, `--ink2`, `--acc`, `--acc-fill`, `--on-acc`, `--acc-edge` (bordo scuro del tasto microfono), `--warn`, `--ok`, `--info` (azzurro dello stato "Inviato"), `--backdrop`, `--paper*`). `globals.css` usa solo le variabili; `no-hardcoded-colors.test.ts` fallisce se un colore è scritto altrove (anche icone e manifest prendono i colori da `DEFAULT_THEME`).
- **Leggibilità**: ogni colore di testo si schiarisce (fondi scuri) o si scurisce (Chiaro) finché ha contrasto almeno 4,5 su fondo e riquadri; il pulsante pieno almeno 3; il testo sul pulsante è bianco o nero, quello che si legge meglio. Vale anche per gli accenti pronti, per gli avvisi e per il testo secondario. Con "Il tuo colore" la pagina dice se è stato regolato.
- **Valori salvati**: il database accetta solo i nomi dei fondi, i nomi degli accenti o `#rrggbb` minuscolo (vincolo `check`); il codice li ricontrolla prima di usarli (`parseBg`, `parseAccent`): qualsiasi altra cosa torna al predefinito. Nella pagina finiscono solo valori calcolati da `resolveTheme`.
- **Applicazione**: il layout principale mette l'aspetto predefinito; il layout di `/app` legge il profilo e aggiunge `:root{…}` con quello scelto. Per evitare il lampo dei colori sbagliati mentre la pagina arriva, `ThemeSync` ricorda l'ultimo aspetto sul telefono (`localStorage`, chiave `cantiere-theme`) e uno script nel `<head>` lo applica prima del disegno; arrivato lo stile del server, lo script cede. Lo script accetta solo testo fatto di variabili CSS, mai `url(...)`. All'uscita ("Esci") la memoria si svuota.
- **Barra del telefono** (in alto e, su Android, quella dei tasti): prende il fondo scelto. L'intestazione della pagina porta sempre quello predefinito (leggere il profilo lì bloccherebbe il prerender); Next la riscrive dopo ogni cambio di schermata (anche qualche decimo di secondo dopo), quindi `ThemeSync` osserva l'intestazione e rimette il colore voluto ogni volta; lo script di avvio lo mette già prima del disegno; l'anteprima in Impostazioni → Aspetto lo cambia dal vivo e uscendo senza salvare torna quello salvato. Fuori da `/app` (login, pagina iniziale) e nel manifest vale il predefinito.
- **Impostazioni → Aspetto**: la scelta si vede subito su tutta la pagina; resta solo con "Salva aspetto". Uscendo senza salvare torna quella salvata.
- **Disposizione**: barra in basso a vetro (Home, Attività, microfono al centro per un nuovo sopralluogo da ogni pagina, Clienti, Listino; icone piene e colore dell'accento sulla voce attiva; "Impostazioni" dall'ingranaggio tondo in alto a destra nelle pagine principali, con sotto il banner della prova quando serve; `bottom-nav.tsx`, `record-fab.tsx`; il microfono è un tasto in rilievo: quadrato arrotondato color accento che sporge poco dalla barra, con il bordo scuro sotto, e si abbassa quando lo premi; sotto c'è scritto "Registra" come sotto le altre voci; su Attività un numero rosso conta le attività scadute o di oggi) nelle pagine principali, con il **+ verde** in basso a destra sempre nello stesso posto (`add-fab`): in Home un sopralluogo scritto, in Attività un'attività, in Clienti un cliente, nel Listino una voce; messa da ogni pagina con la sua sezione; nel sopralluogo e nel preventivo c'è la barra in alto con pulsanti tondi, e in basso nel sopralluogo una barra uguale con Anteprima · microfono (stesso tasto in rilievo) · Invia. Font Plus Jakarta Sans incluso nell'app (`next/font`). Icone a tratto disegnate in `icons.tsx`.
- **Scelte e pannelli**: una scelta breve aperta da un pulsante si allarga da quel pulsante (`ChoicePop`, animazione `.morph-pop` con origine nel pulsante): si apre sotto se c'è posto, altrimenti sopra; un tocco su una voce sceglie; la X in alto a destra, un tocco fuori, Esc o il tasto indietro chiudono (la X c'è anche in ogni `Sheet`, ferma in alto mentre il pannello scorre); oltre 8 voci compare "Cerca…". La usano stato "Perso" del preventivo (motivo), "Raggruppa", "Sposta in" e "Prezzi dal listino". I pannelli con campi da compilare restano `Sheet` dal basso, e dentro un modulo i menu a tendina restano nativi.
- **Indietro** (`BackButton`, `back-button.tsx`; logica in `back-nav.ts`): la freccia in alto torna alla pagina da cui si è arrivati, come il tasto del telefono (Home → sopralluogo → Indietro = Home, non il cliente). `NavTracker` nel layout di `/app` ricorda le pagine viste nella scheda (`sessionStorage`, chiave `cantiere:nav`); se non c'è una pagina prima (link aperto da fuori, icona, scheda nuova) va alla pagina sopra (cliente, Clienti, Home, Tu) al posto di quella attuale.
- **Cambio di schermata**: la parte fissa della pagina arriva subito; mentre arrivano i dati si vede `PageSkeleton` (riquadri vuoti della stessa forma), che compare subito con una breve dissolvenza: un vuoto prima della sagoma faceva sembrare il passaggio uno sfarfallio. Le pagine leggono il database tutto in parallelo.

- **Marchio Dexsite** (`brand.tsx`, colori in `BRAND_COLORS` di `theme.ts`): `BrandMark` è la "d" fatta dal pallino menta (il tasto Registra) e da un'asta dritta chiara, su una piastrella grafite sempre presente, così si legge su ogni fondo; `BrandWordmark` è la scritta "dexsite" minuscola (Plus Jakarta Sans 800, spaziatura stretta) con il pallino menta come puntino della ı (per questo il font carica anche `latin-ext`). Il pallino è **sempre menta**, qualunque accento scelga l'artigiano. Si vede in Accedi, con la frase "Parli in cantiere. Il preventivo è già scritto.". Le icone dell'app (`app/icon.tsx` 512 px, `app/apple-icon.tsx` 180 px) disegnano lo stesso segno a tutto campo con `BrandIconImage` (stesse misure, `MARK`); `app/favicon.ico` (16, 32, 48 px) ha solo il pallino su grafite, perché l'asta piccolissima non si legge. Tavola del marchio: https://claude.ai/artifact/2g4xFojB9ZRqh9ZWGbgzNj

## Come si prova

Sul telefono (meglio iPhone, nella PWA):
1. Entra: fondo grafite, accento menta.
2. Impostazioni → Aspetto: scegli Chiaro e Giallo, salva; poi "Il tuo colore" con un blu scurissimo: la scritta dice che è stato regolato e tutto si legge.
3. Esci e rientra da un altro browser: l'aspetto è quello salvato.
4. Ricarica più volte una pagina con il fondo Chiaro: non deve comparire un lampo scuro.
5. Esci: in Accedi c'è il logo con la scritta dexsite (pallino menta) anche con fondo Chiaro e accento Giallo; aggiungi l'app alla schermata Home: icona grafite con la d.
6. Test: `theme.test.ts` (tutte le combinazioni e colori difficili, valori malevoli), `boot.test.ts`, `no-hardcoded-colors.test.ts`; database: [supabase/tests/rls_profiles.sql](../../supabase/tests/rls_profiles.sql), deve finire con `OK` (eseguito il 2026-12-06).

## Decisioni rilevanti

Vedi [DECISIONS.md](../../DECISIONS.md): "Nuova interfaccia e aspetto scelto dall'artigiano, prima del PDF" e "Aspetto: come è stato costruito" e "Nome Dexsite e marchio".

## Trappole note / attenzioni

- I permessi su `profiles` sono per colonna: una colonna nuova da modificare dall'app va aggiunta con `grant update (…)`.
- Primo accesso su un telefono nuovo: finché la pagina non arriva si vede l'aspetto predefinito (non c'è ancora nulla in memoria).
- **App installata prima della 6b**: Android conserva i colori del manifest del momento dell'installazione (arancio `#f97316`, fondo bianco) per la barra dei tasti, la schermata di avvio e l'icona, e li mostra anche per un attimo tra una pagina e l'altra. Chrome aggiorna l'app installata da solo, ma solo dopo qualche giorno: per vederla subito, togliere l'app dalla schermata Home e aggiungerla di nuovo.
- Il pannello dal basso è un `<dialog>` nativo: non chiamare `close()` allo smontaggio, l'evento arriverebbe dopo e richiuderebbe un pannello appena riaperto.
