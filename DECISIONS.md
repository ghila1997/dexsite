# Decisioni architetturali

> Log append-only: le voci non si modificano né si cancellano. Se una decisione
> viene superata, si aggiunge una nuova voce che la sostituisce e la linka.

---

## 2026-12-01 — Tenancy: shared schema con owner_id + RLS

**Contesto**: utente target è l'artigiano singolo; un account = un'attività.

**Decisione**: tabelle condivise con `owner_id` e policy RLS di Supabase.

**Alternative considerate**: schema per tenant — eccessivo per un micro-SaaS.

**Conseguenze**: semplice ora; se arrivano i team si aggiunge una tabella organizzazioni.

---

## 2026-12-01 — Auth: Supabase Auth con email e magic link

**Contesto**: l'artigiano usa l'app in cantiere dal telefono.

**Decisione**: Supabase Auth, email/magic link, niente password obbligatoria.

**Alternative considerate**: email+password — attrito in cantiere.

**Conseguenze**: dipendenza dalla consegna email; ruoli non necessari ora.

---

## 2026-12-01 — Billing: abbonamento flat via Stripe Checkout

**Contesto**: prezzo previsto flat mensile.

**Decisione**: Stripe Checkout + webhook; il modulo espone solo "abbonamento attivo sì/no". Costruito per ultimo.

**Alternative considerate**: a consumo (per sopralluogo/minuti) — rispecchia il costo AI ma billing più complesso; da rivalutare se i costi AI pesano.

**Conseguenze**: nessun gating per feature, solo attivo/non attivo.

---

## 2026-12-01 — Piattaforma: PWA ora, nativa (Capacitor) eventualmente dopo

**Contesto**: uso da telefono in cantiere; si vuole partire veloci.

**Decisione**: PWA Next.js mobile-first; logica nel backend (Supabase) così il frontend è un guscio sostituibile. Prototipo UI come artifact opzionale prima della PWA vera.

**Alternative considerate**: app nativa da subito — più lavoro, store.

**Conseguenze**: rischio registrazione audio su iOS Safari, da validare nella tappa 3.

---

## 2026-12-01 — Stack e provider AI: Next.js + Supabase, Deepgram, OpenAI

**Contesto**: serve trascrizione italiana e estrazione strutturata dal parlato.

**Decisione**: Next.js + Supabase; Deepgram per speech-to-text; OpenAI per estrarre voci e task in JSON validato. Provider dietro interfaccia sottile e job asincroni.

**Alternative considerate**: altri provider STT/LLM — da riguardare in corso d'opera.

**Conseguenze**: costo per minuto audio e per chiamata LLM da monitorare; cambio provider isolato.

---

## 2026-12-01 — Hosting Vercel, CI GitHub Actions, progetto Supabase dedicato

**Contesto**: tappa 1, serviva un deploy semplice per un micro-SaaS.

**Decisione**: Next.js su Vercel con deploy da GitHub (Root Directory `apps/web`); CI su GitHub Actions (lint, typecheck, test, build, controllo anti-segreti sul bundle); progetto Supabase nuovo `cantiere` in eu-central-1, separato dagli altri progetti.

**Alternative considerate**: riusare un progetto Supabase esistente — dati mescolati tra app.

**Conseguenze**: piano free con limite di 2 progetti Supabase attivi; le anteprime Vercel richiedono login (si prova su produzione).

---

## 2026-12-01 — Auth: email e password al posto del codice OTP

**Contesto**: si era scelto il magic link, poi il codice a 6 cifre via email (il link su iPhone si apre in Safari e non nella PWA installata). Supabase non permette di modificare i template email senza un SMTP personalizzato, quindi il codice non è realizzabile subito.

**Decisione**: accesso e registrazione con email e password (Supabase Auth). Sostituisce la voce "Auth: Supabase Auth con email e magic link". Il codice OTP si può rivalutare quando ci sarà un SMTP.

**Alternative considerate**: magic link (non regge nella PWA su iPhone); codice OTP (serve SMTP); login con Google (configurazione su Google Cloud).

**Conseguenze**: nessun servizio email necessario per provare. Mancano "password dimenticata" e conferma email, che richiedono un SMTP: da fare prima del lancio (vedi ROADMAP).

---

## 2026-12-01 — Tenancy: convenzione per le tabelle e permessi ridotti

**Contesto**: la tabella `profiles` ha mostrato che Supabase concede permessi larghi (anche `TRUNCATE`) ad `anon` e `authenticated`, che la RLS non filtra.

**Decisione**: ogni tabella con dati cliente ha `owner_id` con default `auth.uid()`, RLS attiva, policy sulle proprie righe e `revoke` dei permessi non necessari. Ogni tabella ha un test anti-leak in `supabase/tests/`. Dettagli in [docs/tenancy/README.md](docs/tenancy/README.md).

**Alternative considerate**: affidarsi alla sola RLS — una seconda barriera costa una riga di SQL.

**Conseguenze**: ogni migrazione futura segue questa convenzione; il test SQL va lanciato a mano (non è in CI).

---

## 2026-12-01 — Flusso: documento vivo a tre zone al posto di voci + report + preventivo separati

**Contesto**: il flusso aggiornato fa evolvere un solo documento (Contesto, Voci di preventivo, Attività) a ogni vocale; la chiusura è revisione e prezzi.

**Decisione**: nuovo modulo core "Documento sopralluogo"; "Estrazione voci" diventa "Estrazione" e lo alimenta; "Attività" è la terza zona (collegabile a una voce, flag `blocca il prezzo`); "Preventivo" è la fase di chiusura. Il modulo "Report" è assorbito dal PDF del preventivo (nessun documento cliente separato). Roadmap ridotta da 8 a 7 tappe. Aggiorna la mappa moduli e la roadmap definite il 2026-12-01 (voci Stack/Piattaforma), senza sostituirle.

**Alternative considerate**: tenere report e attività generati solo a chiusura — non copre il documento che si aggiorna a ogni vocale.

**Conseguenze**: la tappa 4 è la più rischiosa (merge non distruttivo). Se serve un report cliente separato, si riapre il modulo con una nuova voce.

---

## 2026-12-01 — Merge del documento: ciò che l'utente tocca non si sovrascrive; l'AI non inventa prezzi

**Contesto**: il documento si aggiorna a ogni vocale mentre l'artigiano lo corregge.

**Decisione**: ogni riga ha origine (vocale) e flag "toccata a mano" (modifica o riordino); l'estrazione non modifica mai righe con il flag. I prezzi vengono solo dal listino o dall'utente, mai dall'AI. I numeri sono sempre evidenziati; ogni nota ha l'interruttore "va nel PDF / solo interna".

**Alternative considerate**: rigenerare il documento a ogni vocale — distrugge il lavoro manuale.

**Conseguenze**: servono versione o timestamp per riga e test sulle collisioni tra modifica manuale ed estrazione in corso.

---

## 2026-12-01 — Registrazione offline-first nella PWA

**Contesto**: in cantiere spesso non c'è rete; il flusso richiede di registrare "anche senza rete".

**Decisione**: i vocali si salvano in locale (IndexedDB) e partono alla trascrizione appena c'è connessione. Su iOS la sincronizzazione parte ad app aperta, non in background. Sostituisce l'esclusione di "offline" dalla PWA nella roadmap precedente.

**Alternative considerate**: Capacitor subito per il background sync — più lavoro e store; si rivaluta se la PWA non regge.

**Conseguenze**: rischio di perdita audio locale (storage iOS): da testare nella tappa 3 e mostrare lo stato "da inviare".

---

## 2026-12-01 — Invio preventivo con tracciamento apertura (best effort)

**Contesto**: l'artigiano vuole sapere se il cliente ha aperto il preventivo.

**Decisione**: invio mail da provider transazionale con tracciamento apertura, mostrato come "probabilmente aperta". Mai invio senza conferma esplicita. Richiede SMTP/provider e informativa privacy (in ROADMAP, "Da chiudere prima del lancio"). WhatsApp rimandato.

**Alternative considerate**: nessun tracciamento — meno informazione per l'artigiano; link al PDF tracciato — valutabile in tappa 6.

**Conseguenze**: il tracciamento è inaffidabile (Apple Mail Privacy lo falsa); l'interfaccia non deve promettere certezza.

---

## 2026-12-01 — Tappa 3: chiavi composite, permessi minimi e nessuna cancellazione

**Contesto**: le tabelle clients, sites, inspections, voice_notes sono legate tra loro e a un utente. Una chiave esterna semplice non controlla il proprietario: un utente potrebbe puntare a una riga di un altro.

**Decisione**: tutti i collegamenti usano chiavi composite `(id, owner_id)`. Permessi minimi: `select` e `insert`, `update` solo su colonne specifiche, nessuna cancellazione. Un sopralluogo chiuso non si modifica né riapre e non accetta vocali. Il bucket `audio` è privato con regole solo sulla propria cartella; il tipo del file si salva senza parametri `codecs`. L'id del vocale lo genera il telefono, così i nuovi tentativi di invio non creano duplicati. Foto rimandate a dopo.

**Alternative considerate**: chiavi esterne semplici (permettono di agganciarsi a righe altrui); cancellazione subito (richiede di rimuovere anche i file su Storage).

**Conseguenze**: la cancellazione di clienti, vocali e sopralluoghi va progettata insieme alla pulizia dei file. Il test SQL `supabase/tests/rls_inspections.sql` va lanciato a mano a ogni modifica delle regole. Un vocale rifiutato in modo permanente resta in coda: serve un limite di tentativi.

---

## 2026-12-05 — Elaborazione dei vocali con rotta server e stato nel database

**Contesto**: dopo ogni vocale servono trascrizione e estrazione, che richiedono secondi e dipendono da provider esterni.

**Decisione**: rotta `POST /api/voice-notes/[id]/process` (massimo 60 s) chiamata dal browser, che esegue trascrizione (Deepgram `nova-3`, italiano) ed estrazione (OpenAI `gpt-5.4-mini`, JSON a schema rigido) con i permessi dell'utente. Lo stato (`pending`, `transcribing`, `extracting`, `done`, `error`) sta su `voice_notes`, con presa in carico atomica, ripresa dopo errore e recupero dopo 5 minuti. Chiavi solo lato server. Nessuna coda dedicata.

**Alternative considerate**: coda di job con worker (più infrastruttura, non giustificata a questa scala); elaborazione nel browser (esporrebbe le chiavi). Altri modelli OpenAI: `gpt-5.5` più lento (8,6 s contro 1,9 s) per qualità simile; `gpt-4.1-mini` troppo povero nel primo test.

**Conseguenze**: se il telefono resta senza rete dopo l'invio, il vocale resta in attesa e riparte alla riapertura. Nessun tetto di costo per utente. Il modello si cambia con la variabile `OPENAI_MODEL`.

---

## 2026-12-05 — Modello a computo: voci neutre, prezzi dal listino

**Contesto**: l'AI non può sapere come ogni artigiano prezza (a punto, per variante, a corpo). Forzare la granularità in estrazione sbaglierebbe per qualcuno.

**Decisione**: l'estrazione produce voci neutre e granulari (cosa + variante + ambiente + quantità + unità), senza prezzi. Il prezzo viene dal listino dell'utente (prezzo unitario × quantità) o a mano; la granularità "giusta" la dà il listino. Il listino anticipa la chiusura nella roadmap perché alimenta nomi coerenti, parole chiave per la trascrizione, abbinamento e prezzi, e cresce da solo ("salva nel listino" quando si prezza una riga libera). Alternativa scartata ora: modello a due livelli in tabelle separate, da riconsiderare solo se l'uso vero lo richiede.

**Alternative considerate**: una riga per prodotto prezzato (dipende dall'abitudine di ognuno); una riga sola con varianti nel testo (si perde informazione, si divide a mano).

**Conseguenze**: più righe da rivedere sul telefono (da verificare con l'uso); servono nomi coerenti per evitare duplicati. Il prezzo non esiste nello schema dell'AI: non può inventarlo.

---

## 2026-12-05 — Raggruppamento facoltativo e prezzo per gruppo

**Contesto**: l'artigiano raggruppa per stanza e mostra al cliente il prezzo della stanza, con le sottovoci elencate senza prezzo, ma inserisce i prezzi singoli per fare il conto. Altri lavori non hanno stanze.

**Decisione**: l'ambiente è un testo facoltativo sulla riga (mai inventato né forzato dall'AI). Le Voci si raggruppano per ambiente solo se almeno una riga ne ha uno, con interruttore; le righe senza ambiente stanno in "Generale". In chiusura il gruppo (stanza o altro) avrà un totale calcolato dalle righe, sovrascrivibile, e una scelta su cosa vede il cliente (solo totale e sottovoci senza prezzo, oppure prezzi delle righe).

**Alternative considerate**: tabella degli ambienti subito (prematuro: la migrazione dal testo sarà semplice quando serve); raggruppamento obbligatorio per stanza.

**Conseguenze**: se serviranno misure per ambiente o gruppi non basati sulle stanze, si introduce una tabella dei gruppi con una nuova voce. Da definire: se il totale del gruppo si arrotonda a mano di solito.

---

## 2026-12-05 — Dati strutturati sulle righe, viste scelte dall'utente

**Contesto**: ogni artigiano organizza il preventivo a modo suo (a punto, stanza per stanza con sottovoci, per lavorazione). Raggruppare in automatico per stanza imporrebbe un modo di lavorare.

**Decisione**: le righe sono atomiche e portano attributi facoltativi (ambiente da un elenco del sopralluogo con misure facoltative, categoria/lavorazione, tipo manodopera/materiale/a corpo). Il raggruppamento e la presentazione al cliente sono viste scelte dall'utente (predefinito: nessun raggruppamento), con preset per mestiere e "ricorda la mia scelta" al posto di un pannello di impostazioni lungo. L'AI compila gli attributi solo se detti, non raggruppa mai. Le zone (Contesto, Voci, Attività) restano fisse perché sono il significato della riga. Sostituisce la parte "Le Voci si raggruppano per ambiente solo se almeno una riga ne ha uno" della voce "Raggruppamento facoltativo e prezzo per gruppo".

**Alternative considerate**: raggruppamento automatico per ambiente (impone un modo di lavorare); attributi personalizzati generici creati dall'utente (costosi da costruire e da tenere coerenti; si aggiungono attributi specifici solo quando servono).

**Conseguenze**: le impostazioni del gruppo (solo totale, arrotondamento) si legano al gruppo della vista scelta e restano salvate se si cambia vista. Ogni nuova opzione va tenuta al minimo: raddoppia i casi da provare.

---

## 2026-12-05 — Semplicità: solo il minimo per arrivare al preventivo inviato

**Contesto**: la roadmap era cresciuta (foto, misure, categorie, date, IVA per tipo, versioni, listino a tre livelli). L'utente chiede un prodotto semplice e pulito.

**Decisione**: quattro tappe: listino semplice con prezzi sulle righe, preventivo, PDF e condivisione, billing. Listino ridotto a nome, unità, prezzo, e facoltativi costo materiale e ore per unità; un solo costo orario. Il resto è rimandato finché l'uso vero non lo chiede. I prezzi detti a voce si salvano come suggerimento sulla riga, mai applicati da soli (aggiorna la regola "l'AI non riporta prezzi": l'AI continua a non inventarne, ma conserva quelli detti dall'artigiano).

**Alternative considerate**: il piano completo (raddoppia i tempi prima del primo preventivo inviato).

**Conseguenze**: alcune richieste future (imbianchino a mq, promemoria) richiederanno tappe aggiuntive. Misura del successo: tempo dal sopralluogo al preventivo inviato.

---

## 2026-12-05 — Listino come vocabolario: abbinamento prudente, sinonimi, elenchi tipo

**Contesto**: due strade: lasciare l'AI libera di creare le voci, oppure predefinire le voci per mestiere e farle solo applicare.

**Decisione**: il listino dell'utente è il vocabolario; l'AI crea righe libere solo quando non c'è corrispondenza. Abbinamento in tre livelli: certo (AI), identico per nome o sinonimo (codice), incerto come suggerimento da confermare. Mai abbinamenti forzati. I sinonimi si imparano dalle correzioni dell'utente. Elenchi tipo senza prezzi come punto di partenza facoltativo, preparati un mestiere alla volta e solo dopo la revisione di qualcuno del mestiere (per ora elettricista e imbianchino, scritti da conoscenze generali). Il prezzo nel listino diventa facoltativo ("da prezzare").

**Alternative considerate**: vocabolario chiuso per mestiere (forza voci fuori standard su voci simili con prezzi sbagliati, e un listino generico non coincide con quello di nessuno); AI completamente libera (nomi incoerenti, doppioni, prezzi sempre a mano); elenchi per tutti i mestieri subito (contenuto non verificato).

**Conseguenze**: prima del lancio commerciale servono elenchi per i 5-6 mestieri principali, ciascuno rivisto da un artigiano. Qualità dell'abbinamento da misurare con l'uso.

---

## 2026-12-05 — Niente elenchi tipo: il listino parte vuoto

**Contesto**: gli elenchi tipo per mestiere (elettricista, imbianchino) andavano comunque prezzati voce per voce e riempivano il listino di voci non usate.

**Decisione**: elenchi tipo rimossi dal codice e dall'interfaccia. Il listino parte vuoto e si riempie dall'uso ("Salva nel listino" dal sopralluogo) o a mano. Sostituisce la parte sugli elenchi tipo della voce "Listino come vocabolario: abbinamento prudente, sinonimi, elenchi tipo", incluso il punto sugli elenchi per i mestieri principali prima del lancio. Restano abbinamento prudente e sinonimi imparati.

**Alternative considerate**: tenerli come pulsante facoltativo (scartato dall'utente); aggiungere al listino ogni voce detta in automatico (riempie il listino di voci una tantum, errori di trascrizione e doppioni).

**Conseguenze**: i primi sopralluoghi hanno meno abbinamenti automatici. Proposta aperta: salvataggio nel listino al momento in cui si prezza una riga, con spunta attiva di default.

---

## 2026-12-06 — Prezzi: costo d'acquisto nel listino, ricarico sul preventivo, voce Manodopera

**Contesto**: l'artigiano conosce quanto paga il materiale, raramente un "prezzo di vendita di listino" o il proprio costo orario. Il ricarico lo decide lavoro per lavoro (cliente, dimensione, concorrenza), e molti non ricaricano affatto il materiale e guadagnano solo sulla lavorazione.

**Decisione**:
- Listino: il dato principale è il **prezzo d'acquisto** (la colonna `material_cost` già esistente). Il prezzo di vendita resta facoltativo, per chi ragiona già "al mq" o "a corpo".
- Preventivo (tappa 6): un **ricarico materiali in percentuale per preventivo**; vuoto vale 0%, cioè materiale al costo. Le righe con prezzo d'acquisto e senza prezzo proprio si calcolano come acquisto × (1 + ricarico); se il ricarico cambia, nella bozza si ricalcolano. Una riga con prezzo scritto a mano (o di vendita dal listino) è fissa e non segue il ricarico. All'invio i prezzi si congelano.
- **Tariffa oraria al cliente** nel profilo, facoltativa. Ogni nuovo sopralluogo ha una voce **"Manodopera"** (unità ore, prezzo = tariffa, ore vuote), rinominabile, escludibile ed eliminabile come le altre; se eliminata non ricompare. Se nel vocale si dicono le ore, l'AI le scrive su quella voce; i giorni non vengono convertiti in ore. Una voce a ore senza ore resta fuori dal totale con un avviso.
- Il **costo orario** resta facoltativo e serve solo al margine, con una spiegazione (ⓘ) su come calcolarlo; senza costo orario il riepilogo non mostra avvisi.
- Il cliente vede solo il prezzo finale di ogni riga, mai acquisto e ricarico.

Aggiorna la parte sui prezzi di "Semplicità: solo il minimo per arrivare al preventivo inviato" (un solo costo orario, prezzo di vendita come dato principale del listino).

**Alternative considerate**: prezzo di vendita calcolato nel listino con ricarico generale, ricarico per voce e prezzi bloccati (potente ma pesante da compilare, e il ricarico non dipende dalla voce ma dal lavoro); tariffa al cliente come voce del listino invece che nel profilo (un concetto in meno, ma meno immediato da trovare); ricarichi separati per materiale e manodopera sulla stessa voce (raddoppia i campi).

**Conseguenze**: tappa 5 quasi invariata (cambiano etichette e avviso del costo orario); il grosso entra nella tappa 6. Le "ore per unità" nel listino perdono importanza: da valutare se nasconderle dall'interfaccia.

---

## 2026-12-06 — Manodopera: una tariffa a ora o a giornata, prezzi calcolati vivi, arrotondamento a scelta

**Contesto**: dettagli emersi nel design della parte prezzi della tappa 6. Gli artigiani stimano il lavoro "a occhio" e pensano in giornate (imbianchini, muratori) oppure in ore (elettricisti, idraulici); le stime dimenticano il lavoro nascosto (preparazione, asciugature, pulizia).

**Decisione** (completa "Prezzi: costo d'acquisto nel listino, ricarico sul preventivo, voce Manodopera"):
- **Una sola tariffa al cliente**, con unità scelta una volta nel profilo: **ora o giornata**. La voce Manodopera nasce in quell'unità. L'AI converte solo l'aritmetica sicura ("tre giorni in due" = 6 giornate); un'unità diversa da quella del profilo finisce nella nota, la quantità la mette l'artigiano.
- **Tariffa e ricarico vivono nel preventivo**: la tariffa si copia dal profilo quando il preventivo nasce e si può cambiare per quel lavoro; cambiare il profilo non sposta i preventivi già creati.
- **Prezzo effettivo** di una riga, in ordine: prezzo scritto (a mano o di vendita dal listino), fisso; tariffa per le voci nell'unità della manodopera senza costo d'acquisto; acquisto × (1 + ricarico); altrimenti senza prezzo. Svuotare il prezzo scritto riporta al calcolo. I prezzi calcolati restano vivi fino all'invio (tappa 7).
- **Arrotondamento dei prezzi calcolati** a scelta per preventivo: centesimo (predefinito), 10 centesimi, euro; al valore più vicino, sul prezzo unitario.
- Il prezzo calcolato conta **solo il materiale**: la manodopera passa dalla voce Manodopera, per non contarla due volte.
- Le **ore per unità** escono dal modulo del listino (i valori salvati restano). Torneranno come "resa" in un suggerimento delle ore (dopo la tappa 7). Il confronto stima/realtà va in `notes/`.

**Alternative considerate**: due tariffe insieme, oraria e giornaliera (non tornano tra loro e raddoppiano i casi); tariffa solo nel profilo (cambiarla sposterebbe i preventivi vecchi); stima dei tempi fatta dall'AI (numeri plausibili ma non dell'artigiano: i tempi sono prezzi travestiti); prezzi calcolati copiati sulla riga al momento (non seguirebbero il ricarico scelto dopo).

**Conseguenze**: una voce nell'unità della manodopera senza quantità resta fuori dal totale con un avviso (prima valeva 1). Scheda e preventivo usano la stessa funzione di prezzo.

---

## 2026-12-06 — Due tariffe indipendenti, a ora e a giornata

**Contesto**: con una sola tariffa (a ora o a giornata) un lavoretto a ore per chi lavora a giornate richiedeva un passaggio a mano nel preventivo. L'utente preferisce impostare entrambe e lasciare che la riga scelga da sola.

**Decisione** (sostituisce "una sola tariffa al cliente, con unità scelta una volta" e il passaggio di unità per preventivo, della voce "Manodopera: una tariffa a ora o a giornata, prezzi calcolati vivi, arrotondamento a scelta"):
- Nel profilo e in ogni preventivo due tariffe facoltative e **indipendenti**: a ora e a giornata. Il lavoretto a ore di solito costa di più all'ora, quindi non si ricavano l'una dall'altra.
- Una riga a ore prende la tariffa oraria, una a giornate quella giornaliera. Se manca la tariffa di quell'unità la riga resta senza prezzo con l'avviso "manca la tariffa a ora/giorno"; mai conversioni.
- L'AI scrive la manodopera nell'unità detta, senza convertire.
- La voce Manodopera nasce a giornate se è impostata la tariffa a giornata, altrimenti a ore.
- Il **costo** resta uno solo, per ora (margine): una giornata conta 8 ore. Il costo, a differenza del prezzo, cresce col tempo in modo lineare.
- Le colonne `labor_unit` restano nel database ma non sono più usate dall'app.

**Alternative considerate**: unità del preventivo modificabile con avviso e pulsante (costruita e scartata: un passaggio in più a ogni lavoretto); tariffa oraria ricavata dalla giornaliera (fa perdere soldi sui lavori piccoli); due costi, orario e giornaliero (un campo in più che quasi nessuno compila).

**Conseguenze**: giornate di più o meno di 8 ore danno un margine un po' ottimista o pessimista; le ore della giornata si potranno impostare se servirà.

---

## 2026-12-06 — Niente voce Manodopera automatica: il tempo va sulla riga del lavoro

**Contesto**: con la voce "Manodopera" creata in ogni sopralluogo, un lavoretto detto a tempo ("sistemare la macchia, quattro ore") finiva sia sulla Manodopera sia su una voce nuova, pagato due volte. I software per artigiani (es. Tradify) non hanno una riga di manodopera fissa: il tempo è una riga che descrive il lavoro, con quantità in ore e la tariffa come prezzo; i software da computo mettono la manodopera dentro il prezzo di ogni voce.

**Decisione** (sostituisce la voce Manodopera automatica di "Prezzi: costo d'acquisto nel listino, ricarico sul preventivo, voce Manodopera" e delle voci successive):
- Il sopralluogo nuovo parte vuoto.
- Il tempo detto per un lavoro preciso è la quantità di quella riga (ore o giornate, misure nel dettaglio), prezzata con la tariffa a ora o a giornata.
- Il tempo detto per tutto il lavoro diventa una sola riga "Manodopera", creata dall'AI solo se detto.
- Lo stesso tempo va su una sola riga; nel codice resta la regola che toglie le ore dalle voci nuove quando lo stesso vocale le scrive su una riga di manodopera esistente.

**Alternative considerate**: tenere la Manodopera automatica mettendo la descrizione nel suo dettaglio (righe anonime, e il problema si ripresenta per ogni lavoretto).

**Conseguenze**: resta possibile pagare due volte lo stesso lavoro se una voce ha un prezzo a misura dal listino (che comprende il lavoro) e si dice anche il tempo totale; l'artigiano lo vede ed esclude una riga. Un avviso si aggiunge se il caso capita davvero.

---

## 2026-12-06 — Revisione della tappa 6: un solo calcolo dei totali, niente conti all'AI, merge senza toppe

**Contesto**: dopo una giornata di cambi di strada sulla parte prezzi, una revisione ha trovato: scheda e preventivo con totali diversi (la scheda contava le voci interne e ignorava lo sconto); una regola nel merge che toglieva tempi veri dalle righe nuove; un'istruzione all'AI cresciuta a toppe e contraddittoria ("non convertire mai" contro "tre giorni in due = 6"), con esempi uguali alle frasi usate per provarla; colonne e codice delle versioni scartate (`labor_unit`, ore per unità, "Aggiorna anche nel listino"). Nei commit d42c0d5 e 0763269 c'erano anche scelte senza una voce qui: abbinamento certo al listino solo con la stessa unità, settimane non convertite, regola anti-doppione ristretta.

**Decisione** (sostituisce le parti indicate delle voci "Manodopera: una tariffa a ora o a giornata, prezzi calcolati vivi, arrotondamento a scelta", "Niente voce Manodopera automatica: il tempo va sulla riga del lavoro" e "Semplicità: solo il minimo per arrivare al preventivo inviato"):
- **Un solo calcolo dei totali**: la scheda del sopralluogo mostra gli stessi numeri del preventivo (imponibile dopo lo sconto, costi e margine delle sole voci che vanno al cliente). Prima che il preventivo esista, la scheda usa le impostazioni con cui nascerà.
- **L'AI non fa conti sul tempo**: quando serve un conto (persone, settimane, mesi) lascia la quantità vuota, mette l'unità e scrive nel dettaglio le parole dette; la riga resta fuori dal totale con l'avviso "mancano le giornate". Sostituisce "l'AI converte solo l'aritmetica sicura (tre giorni in due = 6 giornate)": un numero vuoto si vede, uno sbagliato no.
- **Il merge non tocca mai quantità e unità** dette dall'AI: tolta la regola che cancellava un tempo ripetuto (sostituisce l'ultimo punto della voce "Niente voce Manodopera automatica…"). Un tempo contato due volte l'artigiano lo vede ed esclude una riga.
- **Abbinamento al listino solo con la stessa unità** (scritta anche in modo diverso: mq = m2): con unità diverse resta un "Forse…?", e se l'artigiano conferma vede un avviso sulle unità.
- **Istruzione all'AI riscritta** secondo la guida di OpenAI: ruolo `developer` per la parte fissa, sezioni con titoli, il motivo delle regole, ordine esplicito delle regole sul tempo, esempi diversi dalle frasi di prova (un test lo controlla), descrizioni dei campi nello schema.
- **Prova con l'AI vera** fissa nel repo (`npm run eval:ai`, fuori da `npm test` e dalla CI). Toglie "insieme di prova per l'estrazione" dai rimandati della roadmap: a ogni cambio dell'istruzione si misura invece di provare a mano.
- **Tolti**: "Aggiorna anche nel listino" sulla riga (un campo vuoto poteva svuotare il prezzo di vendita del listino; il listino si cambia dalla sua pagina); le ore per unità dai conti e dal codice; le colonne `labor_unit` e `labor_hours` (nessun dato presente).

**Alternative considerate**: tenere la regola anti-doppione con controlli più fini (resta fragile: dipende dal titolo "Manodopera" e dai numeri uguali); un secondo campo "tempo" sulla riga accanto alla quantità (risolverebbe pezzi + tempo, ma aggiunge un campo a schermo e nei conti per un caso raro); far fare all'AI i conti con le persone (sbaglia in silenzio, misurato 3 volte su 3).

**Conseguenze**: "due giorni in due" o "una settimana" chiedono all'artigiano di scrivere il numero. Con l'AI vera, sulle 12 frasi di prova, 34 risposte giuste su 36 (2026-12-06); restano incerti "due lampadari, circa tre ore" (a volte una riga Manodopera a parte) e l'attività che blocca il prezzo (a volte manca). La migrazione che toglie le colonne va applicata dopo il deploy del codice nuovo.

---

## 2026-12-06 — Nuova interfaccia e aspetto scelto dall'artigiano, prima del PDF

**Contesto**: una revisione dell'interfaccia ha trovato: ogni riga mostra sempre 7-8 comandi; "Registra" sta in alto ed esce dallo schermo; arancio usato ovunque e un solo grigio, testo attenuato con la trasparenza; il riquadro di costi e margine uguale ai blocchi per il cliente; tema scuro a metà. Quattro giri di prove visive: scartati gli stili "da generatore" e quelli a tema mestiere; approvata la direzione a riquadri scuri presa dalle immagini di riferimento dell'utente.

**Decisione**:
- Nuova tappa "Aspetto e interfaccia" (6b) tra il preventivo e il PDF, modulo "Aspetto" nella mappa. Numerata 6b per non cambiare i riferimenti alla tappa 7 già scritti qui sopra.
- L'artigiano sceglie l'aspetto: fondi pronti (Grafite, Ardesia, Notte, Chiaro) e accento tra 6 pronti o libero, con correzione automatica del contrasto. Il fondo non è libero: un fondo sbagliato rende l'app illeggibile, un accento si può correggere.
- Scelta salvata nel profilo (protetta dalle regole RLS già presenti), non nel browser: deve restare cambiando telefono.
- Il preventivo per il cliente non segue l'aspetto dell'app.

**Alternative considerate**: solo combinazioni pronte (più semplice, ma l'utente vuole il colore libero); solo colore libero (rischio di combinazioni illeggibili); farla dopo il PDF (si rifarebbe la grafica del preventivo due volte).

**Conseguenze**: tutte le schermate vanno toccate; il PDF parte da una grafica già stabile. Aspetto predefinito per chi entra la prima volta: Grafite con accento menta (scelta dell'utente).

---

## 2026-12-06 — Aspetto: come è stato costruito

**Contesto**: costruzione della tappa 6b. Il design approvato lasciava aperte alcune scelte tecniche, e la prova visiva usava soglie di contrasto basse (2,2 per i pulsanti).

**Decisione**:
- **Tutti i colori calcolati da una funzione** (`resolveTheme`): anche per gli accenti pronti testo, pulsante, avvisi e testo secondario si regolano finché si leggono (testo 4,5, pulsanti 3, testo sul pulsante bianco o nero). Niente tabelle di colori scritte a mano per ogni fondo. Su Chiaro gli accenti escono più scuri che nella prova visiva.
- **Niente lampo di colori**: oltre allo stile messo dal server, l'ultimo aspetto si ricorda sul telefono e uno script nel `<head>` lo applica prima del disegno. Serve perché con il prerender parziale lo stile del profilo arriva in streaming dopo la prima parte della pagina.
- **Home senza cifre in euro**: mostra i sopralluoghi aperti; la cifra dei preventivi in corso arriverà quando l'app saprà quali sono stati inviati (tappa 7).
- **Barra in basso messa da ogni pagina** con la sua sezione invece che dal layout: leggere l'indirizzo nel layout blocca il prerender.
- **Schermata di registrazione senza indicatore del volume**: leggere il microfono con un secondo canale audio è un rischio su iPhone, dove la registrazione è il punto fragile; al suo posto un cerchio che pulsa.
- **Annulla** durante la registrazione: chiede conferma dopo 3 secondi, poi il vocale non si salva.
- Il pannello della riga non mette il fuoco sul primo campo: su iPhone aprirebbe la tastiera a ogni tocco.

**Alternative considerate**: soglie della prova visiva (2,2: pulsanti poco visibili sul Chiaro); colori fissati a mano per ogni coppia fondo/accento (24 combinazioni da mantenere, e il colore libero andava calcolato comunque); indicatore del volume con Web Audio (rimandato finché la registrazione non è provata su iPhone).

**Conseguenze**: un test fallisce se un colore viene scritto fuori da `theme.ts`. I vecchi controlli sempre visibili sulle righe (Modifica, ↑, ↓, Sposta in…, Escludi, Dal listino…, Salva nel listino) stanno ora nel pannello della riga; l'etichetta "non in listino" non c'è più (si vede dall'assenza di "listino").

---

## 2026-12-06 — Funzioni Vercel a Francoforte

**Contesto**: il cambio di schermata sembrava un caricamento. Le funzioni giravano nella regione predefinita di Vercel (Washington, `iad1`) e il database a Francoforte (`eu-central-1`): ogni lettura attraversava l'Atlantico, e la scheda del sopralluogo ne faceva sei una dopo l'altra (`/api/health` da solo: circa 0,5 secondi).

**Decisione**: funzioni in `fra1` (`apps/web/vercel.json`), accanto al database. Le pagine leggono il database tutto in parallelo; al posto di "Caricamento…" una sagoma della pagina che compare solo se l'attesa supera 0,25 secondi.

**Alternative considerate**: spostare il database negli Stati Uniti (i dati dei clienti devono restare in Europa); cache dei dati (complicata con dati per utente, inutile con il database vicino).

**Conseguenze**: Deepgram e OpenAI vengono chiamati da Francoforte invece che dagli Stati Uniti: nessun cambio per l'utente, la trascrizione gira già in un job asincrono.

---

## 2026-12-06 — Cambio di schermata senza sfarfallio: sagoma subito e verifica del token sul posto

**Contesto**: dopo lo spostamento a Francoforte il passaggio tra schermate sfarfallava ancora. Misurato nel browser: la parte fissa arriva in circa 60 ms, i dati in 350-450 ms; nel mezzo la zona restava vuota per 0,25 secondi, poi comparivano i riquadri e subito dopo il contenuto. Ogni pagina chiedeva inoltre a Supabase chi è l'utente (`getUser()`), un viaggio in più prima dei dati. Next riscrive anche l'intestazione della pagina circa 0,2 secondi dopo il cambio, rimettendo il colore predefinito della barra del telefono.

**Decisione** (sostituisce la parte "sagoma che compare solo oltre 0,25 secondi" di "Funzioni Vercel a Francoforte"):
- La sagoma compare **subito**, con una breve dissolvenza.
- Le pagine verificano l'utente con **`getClaims()`** (`sessionUser()`): Supabase firma i token con chiave asimmetrica (ES256), quindi la firma si controlla sul server dell'app senza chiamare Supabase. Gli endpoint API restano su `getUser()`. Aggiorna la regola "ogni pagina verifica con `getUser()`" del modulo Auth.
- Il colore della barra si rimette ogni volta che Next riscrive l'intestazione.

**Alternative considerate**: tenere in memoria nel browser per 30 secondi le pagine già viste (`staleTimes.dynamic`: tornando indietro sarebbe istantaneo, ma alcune modifiche non ricaricano la pagina e si rischia di vedere per un attimo dati vecchi o modifiche "sparite"); sagoma ancora più tardi (più vuoto, non meno sfarfallio).

**Conseguenze**: con `getClaims()` una sessione chiusa da un altro dispositivo resta valida per le pagine fino alla scadenza del token (1 ora): è lo stesso controllo che fa già il database con RLS. Se le chiavi di Supabase tornassero simmetriche, `getClaims()` richiamerebbe da solo il server (più lento, ma corretto).

---

## 2026-12-06 — Stato del preventivo, attività e statistiche

**Contesto**: rivedendo le schermate, la Home mostrava solo conteggi ("5 aperti", "6 recenti") e non diceva cosa fare. L'utente ha chiesto una sezione Attività a parte, gli stati del lavoro (inviato, confermato, perso, follow-up) e le statistiche. "Aperto/chiuso" sul sopralluogo vuol dire solo "si possono ancora aggiungere vocali": non dice come va il preventivo.

**Decisione**:
- **Quattro stati sul preventivo** (non sul sopralluogo): Da preparare, Inviato, Accettato, Perso con motivo (prezzo, tempi, nessuna risposta, rimandato dal cliente, altro). Colonne `status`, `sent_at`, `decided_at`, `lost_reason` su `quotes`; il database rifiuta un motivo su un preventivo non perso.
- **"Follow-up" e "Chiuso" non sono stati**: il follow-up è un promemoria calcolato (inviato da almeno 7 giorni senza risposta → "Da risentire"), perché uno stato da spostare a mano non lo aggiorna nessuno; "Chiuso" è ambiguo (preso o perso?). "Scaduto" si calcolerà dalla validità, non si segna.
- **Attività** diventa una sezione della barra in basso (Home, Attività, Clienti, Listino); Impostazioni passa all'ingranaggio della Home. Tre gruppi: Da risentire (calcolate), Dai sopralluoghi (la zona Attività dei vocali), Fatte. Le attività "mie", senza sopralluogo, non ci sono ancora: richiedono una tabella nuova.
- **Statistiche** dell'anno, solo quelle che fanno decidere: lavori presi in euro con margine, percentuale accettati, in attesa, giorni medi di risposta, lavoro medio, motivi dei persi. In Home solo un riquadro del mese.
- Finché non c'è l'invio dall'app (tappa 7) "Inviato" si segna a mano; poi scatta da solo.
- Il nuovo modulo e la tappa 6c entrano nella mappa su richiesta esplicita dell'utente ("aggiorna già l'app"), fuori dal passaggio dalla skill di pianificazione: la roadmap qui sopra descrive quanto costruito.

**Alternative considerate**: "Follow-up" come stato (da spostare a mano, si dimentica); stato sul sopralluogo (confonde due cose: raccolta dei dati e andamento commerciale); "Lavoro finito" dopo Accettato (l'app non segue il cantiere dopo il sì, per ora); più periodi nelle statistiche (non servono finché i dati sono pochi).

**Conseguenze**: le statistiche sono vuote finché non si segnano gli stati; senza invio dall'app il lavoro di segnare "Inviato" resta all'artigiano. Migrazione `quote_status` applicata sul database prima del deploy del codice.

## 2026-12-07 — Note a tre livelli (lavorazione, ambiente, tutto il lavoro)

- Una nota si attacca alla lavorazione (campo dettaglio della voce), a un ambiente o a tutto il lavoro. Ambiente e lavoro usano le righe Contesto (scheda rinominata "Note") con `room` impostato o vuoto: nessuna tabella nuova.
- Chi la legge: riuso di `visibility` ("Solo io" = `internal`, "Il cliente" = `pdf`). Le note nascono sempre "Solo io": l'AI non può metterle al cliente (forzato in `planMerge`), l'aggiunta a mano e lo spostamento in Note partono private.
- Nel preventivo le note del cliente stanno sotto il titolo dell'ambiente, oppure in "Cosa abbiamo visto" (generali, o d'ambiente senza gruppo, col nome della stanza davanti).
- Migrazione `context_notes_internal`: le righe Contesto esistenti passano a "Solo io" (prima `pdf` era solo il default della colonna).
- Limite noto: l'AI può attaccare una nota al livello sbagliato; si sposta dal campo "A cosa si riferisce".

## 2026-12-07 — Pagina "Tu" al posto delle Impostazioni

- Il cerchio con le iniziali in Home porta a "Tu": La tua impresa (dati e logo), Prezzi (tariffe spostate dal Listino, più IVA e condizioni predefinite), Aspetto, Esci. Le statistiche restano in Home, col riquadro del mese sempre visibile anche vuoto.
- Dati dell'impresa e logo nel profilo, perché servono all'intestazione del PDF (tappa 7). Logo in un bucket privato con policy per cartella del proprietario.
- "Aiuto e feedback" non c'è: manca un contatto vero da mostrare.

## 2026-12-07 — In Home l'ingranaggio, non le iniziali

Sostituisce il punto "cerchio con le iniziali" di "Pagina Tu al posto delle Impostazioni": su richiesta dell'utente in alto nella Home torna l'ingranaggio, che apre la stessa pagina "Tu". Le iniziali restano dentro "Tu" (o il logo, se caricato).

## 2026-12-07 — Microfono al centro della barra in basso

- Scelta dell'utente tra quattro varianti: la barra ha due voci per lato e al centro un pulsante tondo che esce dalla barra per iniziare un nuovo sopralluogo da qualunque pagina principale. Registrare è il gesto per cui esiste l'app.
- Il pulsante grande "Nuovo sopralluogo" in Home sparisce (sarebbe un doppione); i cantieri si leggono al tocco del microfono, senza caricarli in ogni pagina. Senza cantieri porta a "Nuovo cliente".
- Icone della barra ridisegnate: a tratto sottile, piene quando la voce è attiva.

## 2026-12-07 — Registrazione rapida: si registra subito, il cliente dopo

- Il microfono della barra registra al tocco; il sopralluogo nasce "Da assegnare" (`inspections.site_id` facoltativo) e il cliente si sceglie dopo o lo propone l'AI da quello che si dice. Scelta dell'utente: niente cliente preselezionato.
- Offline-first: id del sopralluogo generato sul telefono, creato dalla coda insieme al primo vocale (idempotente).
- Il suggerimento del cliente è una chiamata AI separata e piccola, solo per i sopralluoghi da assegnare: metterlo nella stessa risposta dell'estrazione peggiorava un caso esistente ("attività che blocca il prezzo", da 3/3 a 0/3 nell'eval). L'abbinamento al cliente lo decide il codice e lo conferma sempre l'artigiano.
- Un sopralluogo da assegnare non si chiude (chiuso non si modifica più). Sotto i 2 secondi la registrazione si scarta (tocco per sbaglio).
- Regola d'interfaccia: un riquadro o una scelta aperta da un pulsante si allarga da quel pulsante (`.morph-pop`); i pannelli lunghi con campi restano dal basso.

## 2026-12-07 — Si elimina e si riapre

Sostituisce "nessuna cancellazione" e "un sopralluogo chiuso non si riapre" di "Tappa 3: chiavi composite, permessi minimi e nessuna cancellazione".

- **Si elimina**: cliente, cantiere, sopralluogo, vocale, voce/attività/nota. I figli vanno via a cascata nel database; i file audio li toglie l'app **prima** delle righe (se i file non si tolgono, non si elimina niente: niente registrazioni orfane). Serve per gli errori (registrazioni rapide sbagliate) e per la privacy (un cliente può chiedere di cancellare i suoi dati).
- **Conferma sempre**, nel riquadro che si apre dal pulsante, con l'elenco di cosa sparisce; il rosso è solo per le eliminazioni. «Elimina cliente» sta in fondo al pannello Modifica, lontano da Salva. Niente "annulla dopo": costa molto (file già tolti) per l'uso che ha.
- **Una voce eliminata non torna**: resta una traccia (`removed_items`, zona + titolo normalizzato) e il merge non la ricrea dai vocali successivi. Si confronta il titolo, non l'ambiente; un titolo detto in modo diverso passa. Eliminare un vocale toglie le voci nate da lui non corrette a mano, senza traccia.
- **Riaprire** un sopralluogo chiuso passa da una funzione del database (`reopen_inspection`) che fa solo quello: la regola "chiuso = non si modifica" resta per tutto il resto. Se il preventivo era già inviato, la conferma ricorda di rimandarlo.
- Non ora: archivio dei clienti, duplica sopralluogo. Prima del lancio: «Elimina account» (privacy e App Store).

## 2026-12-07 — PDF condiviso dal telefono, numero all'apertura del pannello

Tappa 7. Dettagli in [docs/invio](docs/invio/README.md).

- Il preventivo parte dal menu "Condividi" del telefono (WhatsApp, Mail, qualunque app), non da una mail mandata dal server: è il canale che gli artigiani usano già, e non serve un dominio di posta. Il tracciamento dell'apertura resta rimandato (serve l'SMTP, vedi ROADMAP).
- Il PDF si prepara appena si apre il pannello, perché su iPhone la condivisione di un file funziona solo subito dopo un tocco. Per lo stesso motivo il numero progressivo per anno si assegna alla preparazione e poi resta fisso: un pannello aperto e chiuso consuma un numero. Accettato in cambio di un invio che funziona su iOS.
- Il numero lo scrive solo una funzione del database (`reserve_quote_number`), mai l'app.
- All'invio si salva una copia di ciò che è partito (`sent_snapshot`) e lo stato passa da solo a "Inviato". Una sola copia: un nuovo invio la sostituisce (niente versioni). La scheda avvisa "Modificato dopo l'invio".
- Logo solo PNG e JPG: il generatore del PDF non legge il WEBP.

## 2026-12-07 — Sopralluogo e preventivo in una scheda sola

Sostituisce la pagina separata del preventivo della tappa 6.

- Stato, totale, avvisi, righe e invio stanno nella scheda del sopralluogo: l'artigiano non deve capire la differenza tra "sopralluogo" e "preventivo", vede un lavoro solo. Il vecchio indirizzo `/preventivo` rimanda alla scheda.
- "Chiudi sopralluogo" va nel menu ⋯; in basso "Registra vocale" e il pulsante di invio.

## 2026-12-07 — Come vede i prezzi il cliente

- Tre scelte: Voce per voce, Per stanza (con "solo il totale" stanza per stanza), Solo il totale. Usano i campi già esistenti `group_mode` e `group_settings`, senza colonne nuove.
- La riga aggiunta a mano va in cima all'elenco, dove si sta guardando.

## 2026-12-07 — Prezzi solo nel profilo, prezzo finale con sconto calcolato

Sostituisce le parti "ricarico e tariffe per preventivo, copiati dal profilo" e "arrotondamento scelto nel preventivo" delle voci del 2026-12-06 sui prezzi.

- **Ricarico, tariffe e arrotondamento sono impostazioni del listino** (Tu › Prezzi), mai del singolo lavoro: si toccano di rado e ripeterle in ogni scheda le metteva sullo stesso piano delle voci. Si leggono dal profilo a ogni calcolo, quindi valgono subito per tutti i preventivi. Le colonne del preventivo restano nel database, non usate. Per un prezzo diverso su un lavoro si usa il prezzo finale o il prezzo scritto sulla riga.
- Conseguenza accettata per ora: anche i preventivi già inviati o accettati, in app e nelle statistiche, seguono i prezzi di oggi; il cliente ha la copia partita e la scheda dice "Modificato dopo l'invio".
- **Predefiniti di ogni nuovo preventivo** nel profilo: IVA, come vede i prezzi, compreso, non compreso, condizioni, firma nel PDF (accesa di partenza: un preventivo firmato vale come accordo). Questi si copiano quando il preventivo nasce, perché sono testi che si adattano al cliente; si cambiano dal pannello d'invio, che offre anche di salvarli come predefiniti.
- **Prezzo finale**: toccando il totale si scrive quanto si chiede (IVA esclusa, IVA inclusa o sconto %) e lo sconto in euro si calcola da solo; con l'IVA inclusa il totale torna al centesimo. Lo sconto resta un numero in euro sul preventivo, come prima. Una cifra sopra la somma delle voci non si accetta.
- **Aggiungere a mano**: un + verde fisso in basso a destra al posto della riga "Aggiungi", con ricerca nel listino, scorciatoie per giornate e ore, riga libera (salvabile nel listino), quantità con − e +, stanza.
- Scartato: un pannello "Prezzi di questo lavoro" nel menu ⋯ (scelta dell'utente: sono impostazioni del listino).

## 2026-12-07 — Prezzi fissati quando il preventivo esce

Sostituisce la "Conseguenza accettata per ora" di "Prezzi solo nel profilo, prezzo finale con sconto calcolato".

- Un preventivo "Da preparare" segue il listino (Tu › Prezzi). Quando passa a inviato, accettato o perso, il database (trigger `quotes_fix_prices`) copia ricarico, tariffe e arrotondamento di quel momento sul preventivo, e da lì valgono quelli: cambiare il listino non sposta i numeri di un lavoro già mandato o preso, né le statistiche.
- Nel database e non nell'app, così vale anche quando lo stato si cambia a mano da "Come va". Usa le colonne già esistenti del preventivo.
- Su un preventivo inviato, se il listino è cambiato, la scheda offre "Usa i prezzi di oggi" (con conferma), poi si rimanda al cliente. Sugli accettati no: il prezzo accettato non si tocca per sbaglio.
- I preventivi già usciti al momento del cambio hanno preso i prezzi del listino di quel giorno.

## 2026-12-07 — Home: cliente e lavoro, titolo dall'AI a fine sopralluogo, ricerca

- **Ogni riga dice chi e cosa**: cliente, poi il titolo del lavoro, poi quando e dove. L'indirizzo da solo confondeva (stesso cliente, stessa via, lavori diversi). Divisa in Oggi / Questa settimana / Prima.
- **Il titolo lo propone l'AI leggendo tutto il sopralluogo** (tutti i vocali e le voci), alla chiusura e quando si prepara l'invio: il primo vocale descrive solo la prima lavorazione, il titolo deve dire il lavoro intero (ristrutturazione totale, impianto elettrico, bagno e cucina). Gira in sottofondo; mentre manca c'è un titolo provvisorio calcolato senza AI. Scartato: titolo dal primo vocale.
- **Il titolo scritto a mano vince sempre**: salvato con `title_source = 'user'`, l'AI non lo sovrascrive. Si scrive con una funzione del database perché la modifica diretta vale solo per i sopralluoghi aperti.
- **Ricerca nel database**, ogni parola deve comparire (cliente, via, titolo, voci), sommata ai filtri di stato. Con i permessi di chi cerca: solo i propri sopralluoghi.
- "Inviato" ha un suo colore (azzurro, calcolato in `theme.ts` come gli altri).
- Rimandati: filtri per periodo e importo, raggruppare per cliente, titolo nel PDF.

## 2026-12-07 — Tipi di voce e abbinamento al listino visibile

- **Quattro tipi**: lavorazione, materiale, manodopera, spesa. Sono quelli che cambiano il conto: il materiale ha il ricarico, la manodopera le tariffe, la spesa passa al costo, la lavorazione ha un prezzo al cliente e al più il costo del materiale dentro. Ogni riga e ogni voce del listino ha la sua icona del mestiere (cazzuola, barattolo, orologio, scontrino), niente pillole colorate. Scartati: noli separati dalle spese, tipi liberi.
- **Il tipo lo decide il listino, non l'AI**: abbinata, prende quello della voce; a ore o a giornate è manodopera; altrimenti propone l'AI e l'artigiano lo cambia con un tocco. I dati già presenti l'hanno preso dai valori.
- **Il margine non si inventa**: una voce con prezzo e senza costo faceva vedere "Margine 100%". Ora il margine si mostra solo con tutti i costi noti, altrimenti "Margine da completare" con le voci che mancano; un costo 0 scritto vale.
- **Le parole dette restano** quando l'AI usa il nome del listino come titolo: senza, non si poteva giudicare se l'abbinamento era giusto. "Non è questa" stacca la riga e la riporta alle parole dette, senza imparare sinonimi.
- **Listino**: tipo scelto per primo e solo i campi di quel tipo; filtri per tipo; la manodopera (tariffe di Tu › Prezzi) in cima, così tutto il listino si vede in un posto.
- Rimandati: avviso "materiale forse già compreso nella lavorazione" (serve un interruttore sulla lavorazione), tipi nel PDF del cliente, prova dell'AI su tipo e parole dette.

## 2026-12-07 — Materiale compreso visibile al posto dell'avviso, vista "Per tipo"

Completa i due punti rimandati in "Tipi di voce e abbinamento al listino visibile".
- **Niente avviso "materiale forse già compreso"**: il doppio conteggio nasce quando l'AI fa una riga a sé di un materiale nominato come caratteristica del lavoro ("tinteggio con lavabile"). Si corregge alla fonte: il materiale resta nella riga del lavoro come **materiale compreso**, e diventa una riga sua solo se se ne dice la quantità o che va a parte. Scartati: l'avviso con l'elenco dei materiali compresi sulla voce di listino (colonne e tocchi in più per un problema evitabile) e la separazione obbligatoria materiale/lavorazione (molti lavori si prezzano al mq con il materiale dentro; l'app non impone come lavorare).
- **Il materiale compreso si vede**: sotto la riga nella scheda e nel PDF ("Materiale compreso: …"), così il cliente sa cosa paga. Testo libero, sulla riga e come predefinito sulla voce di listino; quello detto vale più del listino.
- **Tipi nel PDF solo come scelta**: quarta vista "Per tipo" (Lavori, Materiali, Manodopera, Spese con i totali e "solo il totale" per tipo), anche come predefinito. Nelle altre viste il cliente non vede etichette di tipo.


## 2026-12-07 — Manodopera e materiale al posto di "Lavorazione"

Sostituisce, per i nomi dei tipi e i gruppi della vista "Per tipo", [Tipi di voce e abbinamento al listino visibile](#2026-12-07--tipi-di-voce-e-abbinamento-al-listino-visibile) e [Materiale compreso visibile al posto dell'avviso, vista "Per tipo"](#2026-12-07--materiale-compreso-visibile-al-posto-dellavviso-vista-per-tipo).
- **Provato al telefono, "Lavorazione" non si capiva**: accanto a "Manodopera" sembrava la stessa cosa, e la sola icona non diceva il tipo. Ora l'artigiano sceglie fra tre: **Manodopera**, **Materiale**, **Spesa**, scritti in testa alla riga.
- **"Manodopera + materiale" è un interruttore**, "Con materiale", sulla manodopera, spento di serie: acceso dice che il materiale è compreso nel prezzo, con il nome del materiale facoltativo sotto la riga ("Materiale: …") e nel PDF ("Materiale compreso: …"). Scartati: tenere "Lavorazione" (parola da preventivista, non da artigiano) e tre tipi distinti manodopera / materiale / misto (troppi concetti per una scelta che è un sì o un no).
- **Dentro non cambia il conto**: la manodopera a misura (`work`) e a tempo (`labor`) restano separate e le decide l'unità, perché le tariffe valgono solo a ore e a giornate. Colonna nuova `material_included`; le righe che avevano già un materiale compreso l'hanno acceso.
- **"Per tipo" ha tre gruppi**: Lavori (tutta la manodopera), Materiali, Spese.

## 2026-12-07 — Il prezzo d'acquisto è obbligatorio e blocca l'invio

- **Il prezzo d'acquisto è il minimo da far pagare**: un preventivo non si invia finché un materiale non ha il prezzo d'acquisto, o una manodopera "Con materiale" non ha quanto spendi di materiale, o un prezzo al cliente sta sotto il costo. Il blocco è sull'invio, non sulla scheda: si continua a dettare e correggere. È anche sul server (409 `blocked`), così il numero non si assegna. Scartato: bloccare tutta la scheda finché mancano i costi (impedirebbe proprio di scriverli).
- **Si parte al costo**: con il ricarico vuoto il materiale si vende al prezzo d'acquisto; un ricarico in Tu › Prezzi lo alza su tutti. L'arrotondamento non scende mai sotto l'acquisto. Un prezzo scritto sotto l'acquisto non si salva.
- **La manodopera senza materiale non chiede un costo**: il prezzo è il lavoro. Prima finiva in "Margine da completare" e chiedeva un costo che non esiste.
- **Niente sottorighe di materiale dentro la manodopera**: troppe per il cantiere e l'AI sbaglierebbe le quantità. Si scrive quanto spendi di materiale **in totale** ("2 secchi da 40 = 80 €") e l'app lo divide per la quantità. Chi vuole il dettaglio detta il materiale a parte, con la quantità: diventa una riga Materiale.
- **"Totale" al posto di "Paga {cliente}"** nel riquadro: il nome è già in testa alla scheda.
- Limite accettato: con un materiale nuovo di cui non si sa ancora il prezzo non si invia; si scrive una stima o si esclude la riga.

## 2026-12-07 — Il cliente detto nel vocale si assegna da solo; scelta del cantiere dal cliente

Sostituisce il "mai assegnato da solo" del cliente nominato nel vocale.
- **Assegna da solo quando il cantiere è uno solo possibile**: il nome (o l'indirizzo) detto porta a un solo cliente con un solo cantiere. Prima serviva "Conferma" e non lo si notava: sembrava che il cliente non venisse mai preso. Lo decide il codice, non l'AI; la scheda dice "Dal vocale: … · Cambia" finché è aperto. Con due clienti con lo stesso nome, o un indirizzo detto che non è tra i suoi cantieri, non assegna: propone.
- **Cliente noto con più cantieri o un indirizzo nuovo**: si propone il cliente e si sceglie o si aggiunge il cantiere, con l'indirizzo detto già scritto.
- **Il nome del cliente non va nelle Note**: era un doppione della proposta.
- **Scelta del cantiere: prima il cliente**, con la ricerca sempre presente. Un solo cantiere: un tocco (scelto dall'utente: zero tocchi in più). Più cantieri: si sceglie quale o se ne aggiunge uno. Il "+" sulla riga aggiunge un cantiere a quel cliente. Tolto "Altro indirizzo di un cliente".
- "Di chi è?" diventa **"Cliente e cantiere"** (riquadro) e **"Scegli il cliente"** (pannello): più professionale.

## 2026-12-07 — Foto del sopralluogo

Toglie le foto da "Esplicitamente rimandato" (decisione 2026-12-05): l'artigiano le ha chieste per l'uso vero (com'è ora, come lo vuole il cliente).
- **Su una voce o del sopralluogo**: la foto si scatta dentro la voce (tapparelle, bagno) o nella scheda "Foto" senza voce, e si sposta dopo. Scartato: solo foto libere (in cantiere non si ritrovano) e solo per voce (le foto si scattano prima di sapere le voci).
- **Solo per l'artigiano**: niente foto nel preventivo né nel PDF per ora. Si aggiungeranno se l'uso lo chiede.
- **Coda offline come i vocali**: in cantiere la rete manca. Rimpicciolite sul telefono a 1600 px JPEG (circa 300 KB): caricano in fretta e il bucket resta piccolo.
- **Massimo 10 foto per voce**, private (RLS e bucket per cartella), aggiunte solo a sopralluogo aperto. Eliminando la voce la foto resta senza voce.

## 2026-12-07 — Riepilogo economico compatto e parole da preventivo

- **Il riquadro dei totali diventa una striscia** (imponibile, stato, costi e margine in euro) che apre un pannello con il dettaglio. Prima prendeva metà schermo del telefono sopra le righe, che in cantiere servono di più. Scartati: totale fisso in basso (una fascia in più sempre sopra "Registra vocale") e riquadro grande solo a sopralluogo chiuso (due aspetti per la stessa cosa).
- **Costi e margine in euro nella striscia**, chiesti dall'artigiano per vedere quanto ci guadagna. Si scrive "Costi" e non "Costi materiali": dentro ci sono anche spese e ore (col costo orario), e il margine deve tornare con la cifra mostrata. Il pannello divide i costi.
- **Parole da preventivo vero**: Subtotale, Imponibile, Totale IVA inclusa, Costi stimati, Margine lordo, "punti da verificare"; lo stato "Da preparare" diventa **Bozza**; la scheda "Voci" diventa **Lavori**.
- Scartati per ora (proposti, non scelti): guadagno all'ora con le ore previste, sconto massimo e avviso sotto un minimo. Mai il "netto in tasca" dopo tasse e contributi: dipende dal regime fiscale, un numero sbagliato è peggio di nessuno.

## 2026-12-07 — Linguaggio professionale in tutta l'app

Rivisti tutti i testi dell'interfaccia: devono suonare come un gestionale per preventivi, non come una chat.
- **"Riga" al posto di "voce"** nel sopralluogo e nel preventivo; "voce di listino" resta nel Listino, dove è il termine del mestiere.
- **Errori in forma impersonale**: "Impossibile salvare. Riprova." al posto di "Non riesco a…".
- **Nomi di stati e pagine**: Perso → **Rifiutato** (con "Motivo del rifiuto"); "Come va" → **Andamento** (statistiche) e **Stato del preventivo** (pulsante); "Da risentire" → **Da sollecitare**; "Tu" → **Profilo**; "La tua impresa" → **Dati dell'impresa**.
- **Viste dei prezzi**: Dettagliato, Per ambiente, Per categoria, Solo totale. Nel PDF "Spett.le", "Stato dei luoghi", "Totale IVA inclusa".
- **Tolte le frasi colloquiali** (rassicurazioni, "sto leggendo…", "ricordati di…", "l'hai corretta tu"): restano solo indicazioni brevi e operative.
- Restano il "tu" nel rivolgersi all'artigiano, Buongiorno/Buonasera, lo slogan e "Home".
- I prompt dell'AI non cambiano: sono istruzioni interne, non testi per l'utente.

## 2026-12-07 — Righe del sopralluogo compatte e numerate come nel PDF

- **Numero della riga al posto dell'icona del tipo**, lo stesso nel PDF: al telefono il cliente dice "la 3" e l'artigiano la ritrova. Il numero segue l'ordine del PDF (gruppi della vista scelta), non quello della lista: così coincide sempre. Interne, escluse e manodopera senza ore non vanno al cliente e non hanno numero ("–"). Il numero si calcola, non si salva: le copie dei preventivi già inviati non cambiano.
- **Sintesi come una riga di preventivo**: tipo · quantità × prezzo · ambiente.
- **In lista solo ciò che conta per il cliente o va sistemato**: avvisi, "interna", "esclusa". "Dal listino", "fuori listino", "modificata" e «Dettato: … · Scollega» erano controlli dell'artigiano che raddoppiavano l'altezza di ogni riga: il dettato va nel pannello della riga, sotto "Prezzi dal listino"; "Scollega dal listino" c'era già tra le azioni. Resta sulla riga il "Dal listino: …?" (Collega / Ignora), perché chiede una decisione.

## 2026-12-07 — Il + verde per aggiungere, ovunque

- Ogni schermata che crea qualcosa usa lo stesso + verde fluttuante in basso a destra, come già nel sopralluogo: Clienti (nuovo cliente), Listino (nuova voce), scheda cliente (nuovo cantiere), scheda Foto (aggiungi foto). Tolti i pulsanti "Nuovo cliente", "Nuova voce", "Aggiungi un altro cantiere" e "Aggiungi" che stavano in punti diversi: un gesto solo da imparare.
- Sulle pagine con la barra in basso il + sta sopra la barra, a destra; il microfono al centro resta il gesto principale.
- Restano pulsanti normali dove si aggiunge dentro un pannello (scelta del cliente, foto nella scheda della riga): un + fluttuante sopra un pannello si confonderebbe.

## 2026-12-07 — Aggiornare il listino dalla riga del sopralluogo

- Nel pannello di una riga collegata al listino c'è l'interruttore "Aggiorna anche nel listino", spento di partenza: salvando, prezzi, unità, tipo e materiale vanno anche sulla voce di listino. In cantiere cambia soprattutto il prezzo; andare nel Listino per riscriverlo era un passaggio in più.
- Il nome della voce non cambia: il titolo della riga è spesso specifico del lavoro ("Presa Schuko cucina") e sporcherebbe il listino.
- Le righe già collegate (anche di questo sopralluogo) e i preventivi esistenti non cambiano: i valori restano copiati, come deciso per il listino.
- Scartato: aprire nel sopralluogo il pannello completo del Listino (due pannelli da compilare per la stessa cosa).

## 2026-12-07 — Anteprima del PDF separata dall'invio; barra del sopralluogo come la Home

- **Guardare il PDF non è inviarlo**: prima per vederlo si apriva "Invia al cliente", che assegna il numero progressivo (bruciato se poi non partiva) e con costi mancanti non mostrava il PDF. Ora "Anteprima" apre il PDF com'è adesso, senza numero e sempre; il numero si prende solo da "Invia". Il PDF resta generato al momento, mai salvato a ogni modifica: si salva solo la copia di ciò che parte.
- **Barra del sopralluogo: Anteprima · microfono · Invia**, con il microfono verde al centro come in Home (stesso gesto ovunque, anche con i guanti), scritte sotto le icone. A sopralluogo chiuso il microfono è un lucchetto che chiede di riaprire. Il + per aggiungere resta fluttuante: in barra sarebbero quattro tasti. Scartato: microfono a sinistra e icone senza scritte.
- **Foglio PDF sulle righe della Home**: serve soprattutto quando il cliente richiama, per aprire al volo ciò che gli è stato mandato.
- Il PDF si apre nel lettore del telefono, non dentro l'app.

## 2026-12-08 — Microfono come tasto in rilievo

- **Cosa**: il microfono della barra (Home e sopralluogo) non è più un cerchio che esce dalla barra con l'anello del colore del fondo, ma un quadrato arrotondato color accento che sporge poco, con un bordo più scuro sotto (`--acc-edge`, calcolato in `theme.ts`) e che si abbassa quando lo premi.
- **Perché**: l'anello sembrava un buco nella barra e il cerchio alto copriva l'ultima riga della lista. Il tasto in rilievo richiama un attrezzo fisico, resta l'azione principale e copre meno. Scelto tra 4 varianti (attuale, tasto dentro la barra, pillola "Registra", tasto in rilievo).

## 2026-12-08 — Niente riquadro "Rilevato dal vocale"

- **Cosa**: quando l'elaborazione assegna da sola il sopralluogo (cliente con un solo cantiere detto nel vocale), la scheda non lo segnala più con il riquadro "Rilevato dal vocale · Cambia". Il cliente si vede in cima; se è sbagliato si corregge da «⋯» › Cambia cliente. Resta il riquadro "Cliente e cantiere" sui sopralluoghi ancora da assegnare.
- **Perché**: occupava il posto più in vista della scheda per un'informazione che serve solo quando l'AI sbaglia.

## 2026-12-08 — Preventivo bloccato dopo l'invio (sostituisce la chiusura a mano)

- **Cosa**: inviare il preventivo chiude il sopralluogo; da chiuso righe "Lavori", opzioni e prezzi non si cambiano (lo impone il database con i trigger `items_locked_guard` e `quotes_locked_guard`), né si aggiungono vocali. Per cambiarli: "Modifica" con conferma ("Il cliente ha già questo preventivo"), poi si rimanda e si blocca di nuovo. Attività, note interne, titolo e stato restano liberi. Tolto "Chiudi sopralluogo" dal menu: "chiuso" e "inviato" erano due concetti per la stessa cosa e la chiusura a mano, nascosta nel menu, non la faceva nessuno.
- **Perché**: dopo l'invio era facile cambiare per sbaglio un prezzo che il cliente aveva già; l'avviso "Modificato dopo l'invio" arrivava solo dopo. Il blocco nel database vale anche con due telefoni aperti. Sostituisce la chiusura manuale della voce 2026-12-07 "Eliminare, riaprire, ricordare le voci tolte" per la parte "si riapre".
- **Limite**: l'invio con vocali ancora in elaborazione non chiude (le loro righe devono arrivare); "Invia" aspetta finché ci sono vocali in coda o in elaborazione.

## 2026-12-08 — Niente cantieri: l'indirizzo sta sul sopralluogo

- **Cosa**: tolta la tabella `sites`. Il cliente ha la sua anagrafica completa (nome, telefono, email, indirizzo proprio, codice fiscale, partita IVA, note; obbligatorio solo il nome); ogni sopralluogo ha il suo `client_id` e il suo indirizzo dei lavori (`inspections.address`). La scelta del cliente è un elenco con la ricerca, senza "+" né "N cantieri"; l'indirizzo è proposto da solo (detto nel vocale, poi l'ultimo usato con quel cliente, poi quello del cliente) con gli indirizzi già usati da toccare. Il PDF mostra "Cliente" (con indirizzo e dati fiscali) e "Luogo dei lavori" separati. I dati esistenti: ogni sopralluogo ha preso indirizzo e cliente del suo cantiere, ogni cliente senza indirizzo quello del suo primo cantiere. Migrazione in due passi (`20261208120000` aggiunge e copia, `20261208130000` ricopia e toglie `sites`) per non rompere la versione online nel frattempo.
- **Perché**: il cantiere come oggetto a sé obbligava a scegliere o creare un cantiere prima di lavorare, e il "+" sulla riga del cliente non lo capiva nessuno. Per un artigiano lo stesso indirizzo torna di rado; quando torna, basta riproporlo. Sostituisce la parte "cantieri" della voce "Tappa 3: chiavi composite, permessi minimi e nessuna cancellazione" (le chiavi composite restano, ora su `inspections.client_id`).
- **Limite**: lo stesso cliente con due lavori nello stesso posto non è "un cantiere" con una storia unica: i sopralluoghi si ritrovano per cliente o cercando l'indirizzo.

## 2026-12-08 — "Usa la mia posizione" con Google e il punto esatto salvato

- **Cosa**: nel campo dell'indirizzo dei lavori un pulsante prende la posizione dal GPS (fino a 15 s, la lettura migliore, stop sotto i 15 m), la trasforma in indirizzo con la Geocoding API di Google dal nostro server e salva anche coordinate e precisione sul sopralluogo. L'indirizzo, ovunque compare in cima, apre Google Maps: sul punto esatto se c'è, altrimenti cercando il testo. Mai automatico: solo al tocco.
- **Perché**: l'artigiano vuole ritrovare il posto da casa con un tocco; in campagna, in zona industriale o senza civico le coordinate valgono più di qualunque indirizzo scritto. Google perché è il più preciso sui civici italiani (OpenStreetMap li ha spesso mancanti); dietro un'interfaccia sottile (`lib/geocode.ts`) come gli altri provider. Il civico che Google stima lungo la via si segnala come "stimato".
- **Limite**: la precisione è quella del GPS del telefono: 3–10 m all'aperto, 20–100 m al chiuso, e lo dice. La mappa con il pin da trascinare è rimandata a dopo la prova sul campo. Senza `GOOGLE_MAPS_API_KEY` il punto si salva lo stesso e l'indirizzo va scritto a mano.

## 2026-12-08 — Suggerimenti di Google Maps nel campo indirizzo

- **Cosa**: scrivendo un indirizzo (dei lavori o del cliente) compaiono i suggerimenti di Google (Places API "New", solo Italia); sceglierne uno scrive l'indirizzo pulito e, sul sopralluogo, salva il punto esatto. Scrivere a mano resta possibile, con la scritta "Non verificato su Maps". Stessa chiave `GOOGLE_MAPS_API_KEY`, sempre dal server (`/api/places`).
- **Perché**: un indirizzo scelto da Maps non ha errori di battitura e porta il punto esatto senza GPS (comodo anche da casa). Non lo rendiamo obbligatorio: capannoni, cascine e cantieri nuovi spesso non sono su Maps.
- **Limite**: richiede anche la Places API (New) attiva sulla chiave. Suggerimento e scelta vanno nella stessa sessione di Google per pagare una ricerca sola; senza scelta Google conta ogni suggerimento.

## 2026-12-08 — Registrazione completa, conferma email con callback e password dimenticata

- **Cosa**: Accedi e Registrati sono due pagine (`/login`, `/registrati`) nello stile A scelto dall'utente (tasto del microfono come marchio, Accedi in alto, "Crea un account" sotto). La registrazione chiede nome dell'impresa (obbligatorio), telefono (facoltativo), email, password con l'occhio e il consenso a privacy e condizioni; il trigger `handle_new_user` copia questi dati nel profilo e salva `terms_accepted_at`. I link delle email tornano su `/auth/callback`, che scambia il codice con la sessione; se il link è aperto altrove l'indirizzo risulta comunque confermato e si chiede di accedere; se è già usato o scaduto compare un messaggio chiaro con "Rimanda l'email di conferma". Aggiunte "Password dimenticata" e "Nuova password".
- **Perché**: il Site URL di Supabase era `localhost:3000` e l'app non aveva un punto d'arrivo per i link: dopo la conferma il telefono finiva su una pagina che non si apriva, e un secondo clic dava un errore in inglese. I dati dell'impresa servono comunque sul preventivo: chiederli subito evita di ritrovarseli vuoti.
- **Limite**: le email partono ancora dal servizio di prova di Supabase (mittente Supabase, in inglese, poche all'ora): prima del lancio serve un SMTP proprio (es. Resend) con i testi in italiano. Privacy e condizioni sono una bozza con parti da completare, da far verificare a un professionista.

## 2026-12-08 — Home: Filtri a tendina, ricerca sopra l'elenco, profilo in ogni pagina principale

- **Cosa**: in Home le etichette Tutti / Bozza / Inviato… lasciano il posto a un pulsante **Filtri** accanto alla ricerca, subito sopra l'elenco; "Da sollecitare" diventa uno dei filtri invece di una sezione in fondo. Il riquadro del mese diventa una striscia di una riga. In alto a destra di Home, Attività, Clienti e Listino c'è il tasto tondo con le iniziali dell'impresa che porta a Profilo (via la lente e l'ingranaggio). I titoli provvisori non sono più in corsivo.
- **Perché**: richiesta dell'utente. Le etichette non stavano nello schermo ("Rifiutato" finiva fuori) e "Da sollecitare" in fondo non lo vedeva nessuno. Le impostazioni servono da ogni pagina.
- **Scartato**: riepilogo del mese e saluto in tutte le pagine (proposti dall'utente): i soldi del mese riguardano la Home, nelle altre pagine toglierebbero spazio a quello che si sta facendo; il saluto ripetuto è rumore, ogni pagina ha già il suo titolo.

## 2026-12-08 — Attività con la data e anche senza sopralluogo; sopralluogo scritto dal +

- **Cosa**: un'attività ha giorno e ora facoltativi e la pagina Attività la divide in Scadute, Oggi, Domani, Più avanti, Senza data; sulla barra un numero rosso conta le scadute e quelle di oggi. Il + verde in Attività crea un'attività con cliente e sopralluogo entrambi facoltativi. Le attività restano righe di `inspection_items` (zona Attività): `inspection_id` diventa facoltativo solo per loro e si aggiungono `client_id` (solo per quelle libere), `due_date`, `due_time`. Il + verde della Home crea un sopralluogo scritto (cliente → indirizzo → scheda vuota); il + sta nello stesso posto in Home, Attività, Clienti e Listino. Sotto il microfono c'è scritto "Registra". Un sopralluogo senza indirizzo mostra "Sei sul posto?" (Sono qui / Scrivilo). La scheda cliente elenca gli indirizzi dei lavori.
- **Perché**: richiesta dell'utente dopo le schermate di prova (https://claude.ai/artifact/26wLV6GNU6h1sUGa6baeKH): senza data un'attività non dice quando farla; molte cose da fare (comprare il materiale, richiamare) non nascono da un sopralluogo; in cantiere non sempre si può parlare. Una tabella sola per le attività evita due elenchi da tenere allineati (quelle dettate e quelle scritte) e lascia funzionare spunta, collegamento alle voci e "blocca il prezzo" come prima.
- **Scartato**: un "+" unico con il menu di tutto quello che si può creare (un passo in più ogni volta, e uno schema da app generica); notifiche sul telefono (passo a parte, più grosso: vanno attivate su iPhone e servono un servizio di invio); calcolo dei m² dalle misure.
- **Limite**: il telefono non avvisa: la data si vede solo aprendo l'app. Niente attività ripetute.

## 2026-12-08 — L'AI non fa conti: le misure vanno nel dettaglio

- **Cosa**: misure da moltiplicare ("una parete di 5 per 2,70") lasciano la quantità vuota e finiscono nel dettaglio della voce come "5 × 2,70 m"; la quantità la scrive l'artigiano. Le misure dette su una voce già presente la completano invece di ripeterla; se l'AI la ripropone lo stesso, l'app mette quel testo nel dettaglio della riga esistente invece di scartarlo. Una quantità in un'altra unità (litri di pittura su una tinteggiatura a mq) non tocca la riga. Manodopera solo a ore o a giornate.
- **Perché**: in un sopralluogo vero il secondo vocale ("5 per 2,70") non ha fatto niente, perché la riga riproposta veniva scartata come doppione, e il terzo ("2 litri di vernice") ha messo 2 come quantità della tinteggiatura: "2 m²", un numero sbagliato che sembrava giusto. L'utente ha scelto la via più semplice: niente conti e niente completamenti automatici dei numeri.
- **Scartato**: togliere i m² dai lavori (l'imbianchino fa il prezzo al metro, e l'unità la decide la voce del listino); il conto dei m² fatto dall'app (da rivedere solo se scrivere la quantità a mano pesa davvero); il conto fatto dall'AI (sbaglia senza che si veda).
- **Limite**: un tocco in più per scrivere la quantità. La trascrizione a volte sbaglia le parole del mestiere ("punteggiare" per "tinteggiare"): dare al riconoscimento vocale le parole del listino è un passo a parte.

## 2026-12-08 — Gesti sulle righe: trascina per riordinare, scorri per eliminare

- **Cosa**: dentro il sopralluogo una riga si riordina tenendola premuta (o dalla maniglia ⋮⋮) e trascinandola; le altre fanno posto. Scorrendola a sinistra si elimina, dopo il riquadro di conferma: ogni eliminazione fatta scorrendo chiede conferma (scelta dell'utente). Le attività: verso destra Fatta, verso sinistra Domani, con "Annulla" per 5 secondi (non eliminano niente). Su e Giù escono dal pannello della riga. Negli elenchi dei sopralluoghi (Home, scheda cliente) scorrere a sinistra elimina il sopralluogo, dopo il riquadro di conferma con il riepilogo di cosa sparisce.
- **Perché**: richiesta dell'utente dopo le schermate di prova (https://claude.ai/artifact/26wLV6GNU6h1sUGa6baeKH): aprire il pannello e premere Su/Giù più volte per spostare una riga era lento e brutto. Uno scorrimento può partire per sbaglio: per le eliminazioni l'utente vuole sempre la domanda prima.
- **Scartato**: menu a pressione lunga (il tocco apre già il pannello con tutto); gesti in Clienti, Listino, Vocali e Foto (lì un tocco basta e uno scorrimento nascosto si scopre per sbaglio; per i sopralluoghi l'utente ha chiesto lo scorrimento con la conferma); "Annulla" dopo l'eliminazione al posto della conferma (proposto: un tocco in meno, ma l'utente preferisce la domanda prima); eliminare un'attività scorrendo (succede di rado, Fatta e Domani servono di più); spostare una riga in un altro ambiente trascinandola (si cambia l'ambiente dal pannello); una libreria esterna per il trascinamento (poco codice nostro, provato con i test).
- **Limite**: su iPhone niente vibrazione quando la riga si solleva. Da provare a mano su iPhone: la pressione lunga non deve aprire il menu di Safari.

## 2026-12-08 — Lo scorrimento apre il pulsante, non fa l'azione

- **Cosa**: sostituisce in parte [Gesti sulle righe](#2026-12-08--gesti-sulle-righe-trascina-per-riordinare-scorri-per-eliminare). Scorrendo una riga di lato (righe del sopralluogo, attività, sopralluoghi in Home e nella scheda cliente) la riga resta aperta e mostra il pulsante: Elimina, Fatta / Da fare, Domani. L'azione parte solo toccando il pulsante; Elimina poi chiede conferma come prima. Un tocco altrove richiude la riga senza aprire il pannello.
- **Perché**: provandolo, l'utente non voleva che lo scorrimento facesse partire l'azione da solo (anche con la conferma dopo): prima si sblocca, poi si sceglie.
- **Scartato**: azione allo scorrimento lungo, come in Mail su iPhone (si parte per sbaglio, il motivo stesso della richiesta).
- **Limite**: un tocco in più per Fatta e Domani.

## 2026-12-08 — PDF del preventivo: grafica "A · Classico" con due caratteri incorporati

- **Cosa**: il PDF prende la grafica A tra le quattro proposte (https://claude.ai/artifact/26wLV6GNU6h1sUGa6baeKH): tabella a colonne, gruppi con il subtotale sulla stessa riga, totale grande con riga doppia, Compreso / Non compreso / Condizioni affiancati. Caratteri Source Serif 4 e Inter (licenza OFL), sei file TTF della parte latina dentro il progetto. Resta bianco e neutro come deciso il 2026-12-06. I PDF già inviati, riaperti, escono con la nuova grafica: la copia salvata sono i dati, non il file.
- **Perché**: il PDF di prima era piatto (un solo carattere, niente colonne), il totale poteva restare da solo sulla seconda pagina, i subtotali si ripetevano e c'era "1 giornate". L'utente ha scelto A.
- **Scartato**: B · Colore (fascia del colore dell'app: meno formale; si potrà offrire come opzione), C · Lettera, D · Totale in alto; restare su Helvetica e Times (zero file, ma l'aspetto è da documento di Word); "Valido fino al" (oggi non c'è una scadenza: se serve, un'impostazione nel profilo).
- **Limite**: lettere fuori dalla parte latina (Š, Ž…) perdono il segno; il PDF pesa circa 100 KB in più per i caratteri.

## 2026-12-08 — Un solo riquadro «Da completare» al posto di «Sei sul posto?» e «Cliente»

- **Cosa**: cliente e luogo dei lavori stanno in un riquadro solo in cima al sopralluogo, una riga ciascuno, prima il cliente. Finché il vocale non è letto il riquadro mostra solo "Sto leggendo il vocale…" senza pulsanti, poi compare tutto insieme.
- **Perché**: i due riquadri erano grandi e comparivano in due tempi (prima i pulsanti, qualche secondo dopo la proposta dal vocale), e sembrava un lavoro fatto a metà.
- **Scartato**: una pagina di caricamento a tutto schermo prima del sopralluogo, perché bloccava anche righe, foto e vocali, che si possono già usare.

## 2026-12-08 — PDF: azienda e cliente in due riquadri affiancati

- **Cosa**: nell'intestazione del PDF i dati dell'azienda e del cliente stanno in due riquadri uno accanto all'altro, su un fondo grigio chiarissimo; il luogo dei lavori in fondo al riquadro del cliente. In alto restano il logo (o il nome) e il numero con la data. Variante C tra quattro (https://claude.ai/artifact/JMG88QiBpnzBApYqGmnWXU). Aggiorna l'intestazione della grafica "A · Classico".
- **Perché**: con l'azienda sopra e il cliente sotto l'intestazione era lunga e poco elegante; affiancati si confrontano a colpo d'occhio, come in una fattura.
- **Scartato**: A · colonne divise da una riga (meno ordinata), B · carta intestata con "Spett.le" (più antiquata), D · tre colonne con il luogo dei lavori (colonne troppo strette per indirizzi lunghi).

## 2026-12-08 — Abbonamento: 29 € al mese, prova di 14 giorni senza carta, blocco di AI e invio

- **Cosa**: un solo piano a 29 € al mese + IVA con Stripe Checkout e portale clienti di Stripe. Ogni nuovo account ha 14 giorni di prova senza carta; gli account esistenti prima dell'abbonamento sono gratuiti (`free`). A prova finita o abbonamento scaduto si bloccano l'elaborazione AI dei vocali, il titolo proposto dall'AI e la preparazione del PDF da inviare; leggere, modificare a mano e l'anteprima restano liberi. Un pagamento non riuscito non blocca subito (Stripe ritenta). Lo stato vive nella tabella `billing`, che l'utente può solo leggere e che scrive solo il webhook con la chiave di servizio, sul server. Il webhook rilegge l'abbonamento da Stripe a ogni evento e segna l'evento in `stripe_events` (tabella senza `owner_id`, illeggibile per tutti) solo dopo averlo salvato.
- **Perché**: il costo vero dell'app è l'AI, e il valore per l'artigiano è il preventivo che parte; bloccare tutto farebbe sparire i suoi dati, che restano suoi. Prova senza carta per far provare l'app a chi la riceve da un collega senza ostacoli. Rileggere l'abbonamento invece di fidarsi del contenuto dell'evento rende indifferente l'ordine di arrivo.
- **Interruttore**: senza chiave di Stripe e prezzo nelle variabili d'ambiente l'abbonamento è spento e tutti risultano gratuiti, così si può pubblicare prima di avere Stripe pronto senza bloccare chi si registra (non avrebbe modo di pagare).
- **Scartato**: prova con carta obbligatoria (meno prove); bloccare anche la lettura; piani diversi o a consumo (rimandati, micro-SaaS); salvare lo stato direttamente dai dati dell'evento (fragile con eventi fuori ordine).
- **Limite**: Stripe non emette la fattura elettronica allo SDI; prima di incassare davvero serve un servizio collegato (vedi `notes/prima-dei-pagamenti-veri.md`). Provato finora con i test automatici e il test SQL; la prova con la sandbox di Stripe è rimandata (l'utente non ha ancora potuto configurarla).

## 2026-12-09 — Abbonamento: piano unico, due cadenze (mensile e annuale)

- **Cosa**: resta un solo piano con le stesse funzioni, venduto in due modi: mensile (29 € + IVA) e annuale a un prezzo leggermente più basso di dodici mesi. Stesso prodotto Stripe con due prezzi, così il portale clienti permette di passare dall'uno all'altro. Variabili d'ambiente: `STRIPE_PRICE_ID` (mensile) e `STRIPE_PRICE_ID_ANNUAL`; l'interruttore si accende solo con tutte e due. Il form di Abbonati manda la cadenza, ma il prezzo lo sceglie sempre il server (qualunque valore diverso da `year` vale il mensile). La pagina Abbonamento legge gli importi da Stripe, così non si disallineano dal codice. Webhook e stati dell'accesso non cambiano. Integra la decisione del 2026-12-08 "Abbonamento: 29 € al mese…" senza sostituirla: prova di 14 giorni e blocchi restano come là.
- **Perché**: un solo segmento di clienti (l'artigiano da solo) e zero utenti: tre livelli sarebbero inventati e raddoppierebbero limiti, pagina prezzi e assistenza. L'annuale scontato migliora incasso e permanenza senza costruire nulla di più.
- **Scartato**: tre piani (non si sa ancora dove sta il valore; aggiungere un livello dopo è facile, toglierlo no); prezzi scritti nel codice (si disallineano da Stripe).
- **Da fare in Stripe**: creare il secondo prezzo (annuale) sullo stesso prodotto e decidere l'importo; la percentuale di risparmio sul bottone si calcola da sola.

## 2026-12-09 — App negli store (Android e iPhone) con Capacitor, dopo una prova di fattibilità

- **Cosa**: oltre al sito si pubblica un'app negli store, Android e iPhone insieme, dallo stesso codice con Capacitor. Il sito resta come porta d'ingresso (link dei colleghi, registrazione senza installare). Prima di costruire si fa una prova di fattibilità su telefoni veri (tappa 9a) con criteri scritti in anticipo: più vocali di fila con schermo bloccato e cambio di app senza perderne, modalità aereo con ripresa da sola, gesti (trascinare le righe, scorrere per eliminare, pannello dal basso) come sul sito, e un giudizio dell'utente sulla sensazione. La prova decide anche se l'app contiene i file o apre il sito online. Se un criterio fallisce: difetto preciso → pezzo nativo solo per quella funzione; solo iPhone → esce prima Android; problema generale → React Native (Expo) per tutte e due, mai un'app nativa per iPhone e il sito per Android. Sostituisce la decisione del 2026-12-01 "Piattaforma: PWA ora, nativa (Capacitor) eventualmente dopo" nella parte "eventualmente dopo": la scelta è fatta, resta da provare che regga.
- **Perché**: su iPhone la PWA si installa solo da Safari con "Aggiungi alla schermata Home" e l'utente stesso ha faticato anche da Chrome; un artigiano sui 50 anni non ci riuscirebbe. Lo store dà inoltre fiducia (soprattutto chiedendo un abbonamento) e l'icona sul telefono. Capacitor riusa tutta l'interfaccia già fatta; riscriverla in React Native vorrebbe dire mesi e due interfacce da mantenere per una persona sola.
- **Pagamento**: raccomandato Stripe dal browser (link esterno consentito dagli store, commissione più bassa, accesso sempre dalla tabella `billing`); piano di riserva acquisto dentro l'app con un servizio come RevenueCat. Da decidere alla tappa 9c dopo aver letto i testi ufficiali di Apple e Google, perché le regole sono cambiate nel 2026 e le fonti consultate non concordano (vedi `notes/regole-store.md`).
- **Scartato**: React Native o Flutter da subito (riscrittura di tutte le schermate); Swift e Kotlin separati (impossibile per una persona); restare solo PWA (installazione su iPhone troppo difficile per il pubblico); ibrido con solo le schermate di registrazione native (somma i difetti di entrambi).
- **Aperto**: intestatario degli account Apple e Google (persona fisica o società; gli store possono mostrare i dati di chi vende), legato alla forma legale in `notes/prima-dei-pagamenti-veri.md`; nome e marchio definitivi, perché gli store li chiedono e l'identificativo dell'app non si cambia; per la build iPhone serve un servizio in cloud (l'utente è su Windows, senza Mac); versione di iOS del telefono di prova.

## 2026-12-09 — Abbonamento: 35 € al mese e 350 € all'anno, IVA inclusa

- **Cosa**: il piano costa 35 € al mese oppure 350 € all'anno (10 mesi su 12), IVA inclusa: è il totale che l'artigiano paga. Imponibile 28,69 € al mese e 286,89 € all'anno. In Stripe (sandbox) un prodotto con due prezzi in EUR; Stripe Tax resta spento, quindi il cliente paga esattamente l'importo del prezzo e lo scorporo dell'IVA lo fa la fatturazione elettronica. La pagina Abbonamento scrive "IVA inclusa". Sostituisce la parte sul prezzo ("29 € al mese + IVA") di "Abbonamento: 29 € al mese, prova di 14 giorni senza carta, blocco di AI e invio" e fissa l'importo annuale lasciato aperto da "Abbonamento: piano unico, due cadenze"; il resto di quelle decisioni resta valido.
- **Perché**: molti artigiani piccoli sono in regime forfettario e l'IVA non la recuperano: per loro "29 € + IVA" diventa 35,38 € in fattura. Un totale tondo IVA inclusa è chiaro per tutti; 35 € tiene l'incasso quasi uguale (28,69 € contro 29 € di imponibile).
- **Scartato**: 29 € + IVA e 290 € + IVA (formato abituale per partite IVA, ma fuorviante per i forfettari); 29 € IVA inclusa (imponibile 23,77 €, troppo basso rispetto al costo dell'AI).

## 2026-12-09 — Abbonamento: chi si abbona in prova paga a fine prova

- **Cosa**: se l'artigiano si abbona mentre è in prova, Stripe Checkout crea l'abbonamento con `trial_end` uguale alla fine della prova: la carta si registra subito, il primo addebito arriva quando la prova finisce. Se mancano meno di 49 ore alla fine (Stripe non accetta meno di 48 ore) si addebita subito. Nell'app l'abbonamento in questo periodo vale come attivo ("Attivo, prossimo addebito il …"). Integra "Abbonamento: 29 € al mese, prova di 14 giorni senza carta, blocco di AI e invio" senza cambiarne il resto.
- **Perché**: nella prova con la sandbox chi si abbonava al terzo giorno pagava subito e perdeva i giorni restanti, cioè veniva penalizzato proprio chi decide in fretta.
- **Scartato**: lasciare l'addebito immediato (penalizza chi si abbona presto); allungare la prova di Stripe a 14 giorni pieni da oggi (regalerebbe giorni in più rispetto alla prova promessa).

## 2026-12-09 — Impostazioni a gruppi con l'ingranaggio, banner della prova, abbonamento in tre schermate

- **Cosa**: in alto a destra di Home, Attività, Clienti e Listino torna l'**ingranaggio**, che apre la pagina **Impostazioni** (stesso indirizzo `/app/tu`). Sostituisce, nella parte del tasto con le iniziali, "Home: Filtri a tendina, ricerca sopra l'elenco, profilo in ogni pagina principale" del 2026-12-08; il resto di quella decisione resta. Le Impostazioni hanno in cima il riquadro dell'impresa e quello dell'abbonamento, poi tre gruppi: Preventivi (Prezzi diviso in **Tariffe e ricarichi** e **Documento PDF**), App (Aspetto, **Statistiche**), Account (email di accesso, Esci). In cima alle quattro pagine principali un **banner della prova**, sempre visibile: calmo con i giorni e una barretta, d'avviso negli ultimi 3 giorni, a prova finita e con la carta rifiutata. La pagina Abbonamento cambia con lo stato (in prova con conto alla rovescia e linea del tempo, prova finita con cosa resta e cosa è in pausa, abbonato con piano, carta e scorciatoie verso le schermate giuste di Stripe); i piani si scelgono in una pagina a parte con mensile e annuale **affiancati**, l'annuale già scelto e la percentuale di sconto.
- **Perché**: richiesta dell'utente, che ha approvato le schermate disegnate prima del codice. Le pratiche delle app in abbonamento (pagine di paywall, banner di prova, schermate di prova finita) vanno in questa direzione: un solo invito per volta, i giorni rimasti sempre in vista, alla fine dire cosa è cambiato e che non c'è stato addebito. Le iniziali non dicevano che lì c'erano le impostazioni.
- **Scartato**: banner in basso (si sovrappone alla barra con il microfono); piani in fondo alla pagina della prova (due inviti nella stessa schermata); piani uno sopra l'altro (meno chiaro il confronto); Assistenza e link a Privacy/Termini nelle Impostazioni finché non esistono il contatto e le pagine.

## 2026-12-09 — Abbonamento: prova di un mese

- **Cosa**: la prova gratuita dei nuovi account passa da 14 a 30 giorni (default di `billing.trial_ends_at`, costante `TRIAL_DAYS`). Chi è già in prova tiene la sua scadenza. Sostituisce la durata di "Abbonamento: 29 € al mese, prova di 14 giorni senza carta, blocco di AI e invio"; il resto di quella decisione resta.
- **Perché**: la prova deve far vedere almeno un paio di preventivi veri usciti dall'app e, se possibile, la risposta di un cliente. Un artigiano fa i sopralluoghi a buchi tra un cantiere e l'altro e nei periodi fiacchi (feste, inverno) ne fa pochi: in 14 giorni rischia di non arrivarci. Il costo per noi è basso (pochi centesimi di AI a sopralluogo).
- **Scartato**: prova a numero di preventivi o mista giorni/preventivi (più difficile da spiegare e da costruire; da riconsiderare con dati veri); oltre un mese (la decisione si perde).
- **Da verificare**: con i primi utenti, quanti preventivi inviano in prova e quando si abbonano; se quasi tutti decidono nelle prime due settimane si può tornare a 14.

## 2026-12-09 — Guida al primo accesso: il primo preventivo fatto davvero

- **Cosa**: al primo accesso una guida fa fare all'artigiano il suo primo preventivo vero, un tocco per passo: si accende il tasto vero (Registra, Fine, una voce, Salva, Anteprima) con un fumetto, e toccandolo si fa la cosa e si va avanti. Alla fine "Tienilo" o "Era una prova, eliminalo"; poi in Home "Per iniziare" con quattro caselle che si spuntano da sole (sopralluogo, dati dell'impresa, tariffe, primo invio). Sempre "Salta la guida"; "Rivedi la guida" in Impostazioni; il passo si salva nel profilo (`guide_step`). Gli account già esistenti non la vedono. La guida si aggancia ai tasti con l'attributo `data-guide` e non blocca i tocchi; nessuna libreria esterna.
- **Perché**: richiesta dell'utente, che ha approvato le schermate disegnate. Un giro di fumetti che spiega i menu si salta e si dimentica; fare davvero il primo preventivo insegna di più e lascia qualcosa in mano. Senza dati dell'impresa il PDF esce povero, ed è un motivo concreto per non abbonarsi: per questo "Per iniziare".
- **Scartato**: giro delle schermate senza azioni; preventivo d'esempio già pronto (insegna poco); domanda sul mestiere prima di iniziare (un passo in più, da rivalutare); librerie di tour (stile diverso dall'app, peso in più); bloccare i tocchi fuori dal tasto acceso (se qualcosa va storto l'artigiano resterebbe chiuso dentro).
- **Struttura**: è un modulo piccolo nuovo (`modules/guida/`, tappa 8b) aggiunto senza passare da una revisione della mappa, perché non tocca gli altri moduli se non con gli attributi `data-guide`.

## 2026-12-09 — Divisione delle righe separata dai prezzi

- **Cosa**: "Dettaglio dei prezzi" (Dettagliato / Per ambiente / Per categoria / Solo totale) diventa "Righe e prezzi" con due scelte indipendenti: *Dividi le righe* (Nessuna, Per ambiente, Per categoria) e *Prezzi* (Su ogni riga, Per gruppo, Solo il totale). Con le righe divise e "Solo il totale" il PDF mostra le stanze con le loro righe, senza prezzi né totali dei gruppi. Stessi campi del preventivo (`group_mode`, `group_settings`, più la chiave `*gruppi`); nel profilo il predefinito diventa due colonne (`default_group_mode` nuova, `default_price_view` con `items`/`groups`/`total`, i vecchi `room`/`kind` convertiti). Sostituisce l'elenco delle viste dei prezzi della voce che le fissava a quattro.
- **Perché**: richiesta dell'utente. Il cliente vuole spesso vedere i lavori divisi per stanza anche quando l'artigiano dà solo il prezzo finale; prima dividere per stanza voleva dire mostrare i totali delle stanze.
- **Scartato**: una quinta vista "Per ambiente senza prezzi" (le combinazioni crescerebbero di nuovo una alla volta).

## 2026-12-10 — Scheda della riga a linguette

- **Cosa**: il pannello di una riga di Lavori ha tre linguette, Prezzo (tipo, quantità, prezzo, conto, materiale, listino), Dettagli (descrizione, dettagli, ambiente, visibilità) e Foto; Salva e il menu «⋯» (Escludi, Sposta in, Elimina) stanno sempre in fondo. Il listino è un riquadro solo (Ricorda, oppure Aggiorna / Cambia / Scollega) al posto di cinque comandi sparsi; "Salva nel listino" come azione a sé non c'è più, lo fa "Ricorda nel listino" (ora anche per le spese). Il tipo di riga si cambia nel modulo e vale con Salva, non più da un menu che salvava subito.
- **Perché**: richiesta dell'utente ("confusionaria, troppe cose"). Su tre proposte disegnate (il conto in vista e il resto sotto «Altro», linguette, riepilogo da toccare) ha scelto le linguette.
- **Scartato**: «Altro» richiudibile (proposta A); riepilogo che si modifica toccando i valori (proposta C, un tocco in più per ogni campo).

## 2026-12-10 — Abbinamento al listino: il titolo resta quello detto

- **Cosa**: quando una riga si abbina al listino, il titolo resta quello detto dall'artigiano ("Faretti LED nel controsoffitto"); dal listino arrivano prezzi, unità, tipo e materiale. Il pannello della riga lo dice in una riga piccola sotto il nome («Dal listino · Punto luce», con Cambia e Scollega); "Aggiorna anche nel listino" compare solo se cambi i prezzi. Sostituisce "usa il nome del listino come titolo" della voce sull'abbinamento visibile al listino; le righe già fatte non cambiano.
- **Perché**: il titolo è quello che legge il cliente, e le parole dette sono più precise del nome generico del listino. Con il nome del listino un abbinamento sbagliato (un faretto preso per un punto luce) restava nascosto dietro un titolo che sembrava giusto.
- **Scartato**: nome del listino come titolo (preventivi più uniformi, ma meno precisi e con gli errori nascosti); riquadro del listino nella linguetta Prezzo (troppo ingombrante per un'informazione di contorno).

## 2026-12-10 — Cambio di piano a fine periodo

- **Cosa**: il passaggio dal mensile all'annuale (e viceversa) non avviene subito con il conto dei giorni, ma alla data del prossimo addebito: si finisce il periodo pagato e poi parte il piano nuovo a prezzo pieno. Si prenota dall'app (conferma con data e prezzo, annullabile fino a quella data), con una subscription schedule di Stripe; il portale di Stripe non offre più il cambio di piano.
- **Perché**: per un artigiano una cifra tonda e una data ("dal 22 dicembre, 350 €") si capiscono; un addebito come 337,40 € con il rinnovo spostato va spiegato e fa dubitare. Nessuno perde soldi: il periodo pagato si usa tutto. È il modo degli abbonamenti negli store (Apple, Google).
- **Scartato**: cambio immediato con il conto dei giorni dal portale di Stripe (quello di prima: cifra strana e "paghi solo la differenza" non si capiva); cambio immediato senza conto dei giorni (si perderebbe il resto del mese).

## 2026-12-10 — PDF del preventivo in formato telefono, a sezioni fisse

- **Cosa**: il PDF non è più un A4 ma una pagina larga come un telefono (360 pt, alta come un A4), a una colonna, con uno schema a sezioni fisse uguale per ogni preventivo (una sezione vuota non compare): intestazione con logo, "Preventivo n." e data; **Oggetto** (il titolo del lavoro); Impresa e Cliente affiancati con i dati completi; totale IVA inclusa grande; Note per il cliente; le righe come blocchi ("25 mq × 9,00 €" con l'importo a destra) al posto della tabella a cinque colonne; i conti; Compreso, Non compreso, Condizioni; firma. I dati che mancano non lasciano più righe vuote con l'etichetta. La sezione "Stato dei luoghi" diventa "Note". L'oggetto è il titolo del lavoro: all'invio, se manca, l'AI lo propone prima di fare il PDF, e si corregge dal pannello di invio (o in cima alla scheda). Sostituisce la grafica "A · Classico" a tre zone fisse e i riquadri di Azienda e Cliente (voci del 2026-12-08); caratteri e colori restano quelli.
- **Perché**: il cliente apre il preventivo sul telefono (WhatsApp, mail). Un A4 largo 595 pt veniva rimpicciolito a ~60%: il testo da 9 pt diventava di 4-5 px e bisognava ingrandire e scorrere di lato. Con la pagina stretta il testo a 12 pt resta sui 13 px. L'intestazione segue quella di un preventivo su carta (oggetto, chi lo fa, per chi): l'utente ha scartato "Preventivo per Anna" come poco professionale. Le note del cliente non sono solo lo stato dei luoghi ma anche avvertenze e cose da decidere. Il PDF resta, perché serve un documento da conservare, firmare e girare (commercialista, detrazioni).
- **Scartato**: A4 con caratteri più grandi (per leggere su un telefono servirebbero ~20 pt, un cartellone su carta); link a una pagina web (si legge meglio di tutto, ma era già stato scartato dall'utente, su WhatsApp un link sconosciuto sembra una truffa e il cliente non resta con un file); solo un messaggio di testo o un'immagine; una pagina unica che si allunga sul contenuto (il generatore non lo sa fare); il testo nel messaggio insieme al file (alcune app ricevono due allegati, vedi `send-quote.tsx`); le attività nel PDF (sono promemoria dell'artigiano e parlano spesso del cliente: quello che gli serve si scrive come nota "Il cliente"); impresa e cliente in fondo al documento (ripetevano nome e indirizzo già in alto, e un preventivo corto finiva su due pagine).

## 2026-12-10 — PDF: righe in colonne, un solo totale, oggetto dopo impresa e cliente

- **Cosa**: le righe del PDF tornano in colonne (descrizione · quantità in grassetto · importo con sotto il prezzo unitario "9,00 €/mq"), con le intestazioni una volta sola; il totale compare solo nei conti in fondo; l'oggetto, più piccolo, va dopo impresa e cliente nel riquadro grigio che era del totale; il logo è più grande (fino a 180×56). Aggiorna la voce "PDF del preventivo in formato telefono, a sezioni fisse".
- **Perché**: provato sul telefono dall'utente: due totali uguali sembravano un doppione, l'oggetto a 20 pt era troppo grande, la quantità sotto la descrizione si perdeva e il logo era troppo piccolo. Le colonne leggono come un preventivo vero e restano leggibili su 360 pt perché sono solo tre.
- **Scartato**: il totale in alto (doppione); il calcolo "3 pz × 55,00 €" sotto la descrizione.


## 2026-12-10 — Pagamento negli store: acquisto nell'app con RevenueCat, Stripe sul sito

- **Cosa**: nelle app degli store l'abbonamento si compra con il pagamento di Apple (iPhone) e di Google (Android); sul sito resta Stripe. L'abbonamento è uno solo e vale ovunque. Un servizio come RevenueCat riceve gli acquisti da Apple, Google e Stripe e aggiorna la riga `billing`, che dovrà sapere da dove arriva il pagamento (sito, Apple, Google). Prezzi uguali ovunque (35 €/mese, 350 €/anno). Per chi paga dagli store, disdetta e carta si gestiscono nelle impostazioni del telefono (l'app ci porta); per chi paga sul sito, disdici, riattiva, cambio piano e ricevute stanno dentro l'app e su Stripe resta solo la carta. Si costruisce alla tappa 9c. Sostituisce la raccomandazione "Stripe dal browser con link esterno" della voce "App negli store (Android e iPhone) con Capacitor".
- **Perché**: un'app che fa solo entrare chi ha pagato sul sito rischia il rifiuto di Apple (linea guida 3.1.1/3.1.3(b): ciò che si vende fuori va offerto anche nell'app; casi di app in abbonamento respinte sul forum ufficiale). L'eccezione per le "app lettore" (musica, film, libri) e quella per le aziende non valgono per un artigiano che si abbona da solo. È il modo delle app in abbonamento simili (Duolingo, Canva): non viene respinto, e con la finestra dello store ci si abbona più volentieri. Il costo è la commissione dello store (di solito 15% per i piccoli sviluppatori; le cifre UE dal 1° ottobre 2026 vanno verificate sul contratto).
- **Scartato**: nessun acquisto nelle app (rischio di rifiuto); acquisto nell'app più link "paga sul sito" (nell'UE si può, ma gli store prendono comunque ~10-15% anche sul link, con regole su come mostrarlo: molta complicazione per pochi euro, da rivalutare se i numeri crescono).

## 2026-12-10 — Guida al primo accesso: altri vocali e invio

- **Cosa**: la guida passa da 7 a 9 passi. Dopo Salva della voce si accende il microfono della scheda con "Altro da aggiungere? Registra un altro vocale" e **Avanti** (registrare è facoltativo). Dopo Anteprima si accende **Invia** e, nel pannello, **Condividi** (o Scarica PDF dove il telefono non condivide file), con "scegli WhatsApp, email o un'altra app; per provare, mandalo a te stesso". Toccato Condividi compare la fine. Aggiorna la voce "Guida al primo accesso: il primo preventivo fatto davvero". La guida considera solo i tasti visibili: con `cacheComponents` la pagina lasciata resta nel DOM nascosta e la bloccava (es. "Salva cliente" dopo il salvataggio).
- **Perché**: chiesto dall'utente. Mandare il preventivo è lo scopo dell'app e prima la guida finiva senza farlo vedere; che i vocali si sommano non si capiva da soli. Il menu di condivisione è del telefono: la guida non ci mette fumetti né sa cosa si sceglie, quindi spiega prima e va avanti al tocco su Condividi. "Mandalo a te stesso" evita che un preventivo di prova arrivi a un cliente vero.
- **Scartato**: obbligare a registrare un secondo vocale (allunga e consuma trascrizione); bloccare i tocchi fuori dal tasto acceso (se la guida sbaglia passo si resta chiusi dentro, e nei campi si deve scrivere); allungare la guida con le altre schermate (Attività, Foto, Listino…): ogni passo in più è un punto dove si salta o ci si incastra, meglio un fumetto alla prima apertura di ogni schermata (idea in `notes/`).

## 2026-12-10 — Unità da una lista chiusa, prezzo sempre "€/unità"

- **Cosa**: l'unità di righe e listino si sceglie da un menu: mq, ml, mc, pz, kg, l, ore, giornate; senza unità = a corpo (niente quantità, il prezzo è il totale). Il database rifiuta altro. L'AI può scrivere solo quelle (enum nello schema JSON) e il codice porta alla lista le parole dette: tutto ciò che si conta (sacchi, rotoli, punti luce, viaggi) è pz. Il prezzo dice sempre l'unità, nel pannello della voce, nella riga, nel conto e nel PDF: "€/mq", "9,00 €/pz", "40,00 €/ora"; a corpo "€ a corpo". Sostituisce l'unità a testo libero.
- **Perché**: chiesto dall'utente provando la guida: con "40 mq" non si capiva se il prezzo fosse al mq o il totale. Il testo libero faceva "mq", "Mq", "m2", "litri" per la stessa cosa: il listino doveva indovinarle e l'etichetta del prezzo poteva uscire storta. "€/pz" invece di "€ al pezzo": più professionale (scelta dell'utente).
- **Scartato**: una voce "Altro" con testo libero (riporta il problema; "pz" copre quello che si conta); una lista lunga con sacchi, rotoli, punti luce (menu da scorrere in cantiere, e nel PDF il prezzo resta per pezzo).

## 2026-12-10 — Guida: Invia solo spiegato

- **Cosa**: il passo 9 della guida non apre più il pannello di invio: accende Invia con la spiegazione (oggetto, prezzi, Condividi verso WhatsApp, email o un'altra app) e **Fatto** nel fumetto, che porta alla fine. Aggiorna la voce "Guida al primo accesso: altri vocali e invio".
- **Perché**: proposto dall'utente dopo la prova: aprire Condividi durante la guida mostrava la fine sopra il pannello e poi il menu del telefono, che la guida non vede. Spiegato e basta, niente parte per sbaglio durante una prova.
- **Scartato**: far toccare Condividi davvero (la voce di prima).

## 2026-12-10 — Prova gratuita prima della partita IVA, poi forfettario

- **Cosa**: finché non c'è la partita IVA l'app non incassa nulla: l'abbonamento resta costruito ma spento online con l'interruttore esplicito `BILLING_ENABLED` (senza `true` tutti usano l'app gratis e senza limiti, e la pagina Abbonamento dice "Versione di prova · gratuita, tutto incluso"). Si fa provare l'app a 5–10 artigiani veri (tappa 10). Prima di far pagare si apre la partita IVA in regime forfettario (tappa 11): prezzi senza IVA, dicitura del forfettario sulle fatture, fattura elettronica allo SDI. I dati di fatturazione (azienda o privato) si chiedono dentro l'app al momento dell'abbonamento, non alla registrazione e non nella pagina di Stripe. Le ricevute di Stripe non sono fatture valide in Italia: la pagina "Fatture" arriva con il servizio di fattura elettronica. Ordine: tappa 10, tappa 11, poi pubblicazione negli store (9c-9d). Sostituisce l'accensione "con le chiavi di Stripe su Vercel" della tappa 8.
- **Perché**: un abbonamento venduto a più clienti ogni mese è attività abituale e organizzata, quindi d'impresa: serve la partita IVA a prescindere dall'importo; la soglia dei 5.000 € riguarda i contributi della prestazione occasionale, non un'esenzione, e senza partita IVA non si emettono fatture elettroniche. La prova gratuita serve comunque, a costo zero e senza rischi. Il forfettario è il regime più semplice per partire da soli con pochi incassi (scelta dell'utente, da confermare col commercialista: requisiti, codice ATECO, contributi INPS). L'interruttore esplicito tiene le chiavi di prova online e si accende cambiando un valore.
- **Scartato**: incassare come prestazione occasionale (non adatta a un'attività continuativa, niente fattura elettronica, rischio di blocco dell'account Stripe); togliere il codice dell'abbonamento (è pronto e provato: si spegne e basta); spegnerlo togliendo le chiavi di Stripe da Vercel (si perde la prova in sandbox online); chiedere i dati di fatturazione alla registrazione (frena la prova gratuita).
- **Aperto per la tappa 11**: cosa dare ai tester al lancio (nuova prova di 30 giorni o prezzo da fondatore), servizio di fattura elettronica, vendita ai privati.

## 2026-12-10 — Unità: solo sigle ufficiali, e ore e giornate anche per materiale e spesa

- **Cosa**: il menu delle unità mostra solo sigle: a corpo, m², m, m³, pz, kg, L (nel database restano mq, ml, mc, pz, kg, l). Le stesse sigle nella riga, nel conto, nel pannello e nel PDF: "40 m² × 9,00 €/m²". Ore e giornate entrano nel menu di materiale e spesa (es. noleggio a giornata), con il loro prezzo per unità e senza diventare manodopera a tariffa; nella manodopera restano i tasti "A ore" e "A giornate". "/giornata" anche nell'app, come nel PDF. Aggiorna la voce "Unità da una lista chiusa, prezzo sempre «€/unità»".
- **Perché**: chiesto dall'utente (solo sigle, senza "metri quadri" accanto). Le sigle ufficiali non si confondono: "ml" si può leggere millilitri, "l" minuscola sembra un 1 ("5 l" = "51"). Il noleggio a giornata non si poteva scrivere.
- **Scartato**: "mq" e "ml" di cantiere (più familiari, ma ambigue davanti al cliente); "h" e "gg" per ore e giornate (brutte da leggere per il cliente).

## 2026-12-10 — Dati di fatturazione nell'app e fattura elettronica con Fatture in Cloud

- **Cosa**: i dati per la fattura (azienda o professionista, oppure privato) si chiedono dentro l'app prima di pagare, si controllano (partita IVA, codice fiscale, CAP, provincia, SDI) e si salvano nel nostro database (`billing_details`), con una copia sul cliente Stripe. Stripe Checkout chiede solo la carta. A ogni pagamento incassato il nostro webhook crea la fattura elettronica su Fatture in Cloud (API v2, regime forfettario) e la invia allo SDI; numero e stato si vedono in "Pagamenti e fatture". Prezzi senza "IVA inclusa".
- **Perché**: le ricevute di Stripe non sono fatture valide in Italia; l'utente vuole Fatture in Cloud e aprirà in forfettario (vedi "Prova gratuita prima della partita IVA, poi forfettario"). Tenere i dati da noi rende la fattura indipendente dal servizio scelto e i controlli possono parlare italiano.
- **Scartato**: indirizzo e partita IVA raccolti dal Checkout di Stripe (niente codice fiscale, SDI e PEC; controlli in inglese); un servizio intermedio tra Stripe e Fatture in Cloud (un costo e un punto di rottura in più per due chiamate).
- **Attenzioni**: costruito e spento; il collegamento a Fatture in Cloud va provato con l'account vero alla tappa 11 (nomi dei campi, aliquota del forfettario, marca da bollo), insieme al commercialista.

## 2026-12-10 — Unità: vocabolario unico, menu diverso per tipo di voce

- **Cosa**: le sigle sono le stesse per tutti, ma il menu offre per ogni tipo solo le unità sensate: manodopera a corpo, m², m, m³, pz (a tempo con i tasti "A ore" e "A giornate"); materiale a corpo, m², m, m³, pz, kg, L; spesa tutte, anche ore e giornate. Un'unità fuori dal menu del tipo resta visibile. Aggiorna la voce "Unità: solo sigle ufficiali, e ore e giornate anche per materiale e spesa" (che dava ore e giornate anche al materiale).
- **Perché**: domanda dell'utente ("materiali e manodopera hanno unità loro o uniche?"). Elenchi separati romperebbero il cambio di tipo, l'abbinamento al listino e la lista unica dell'AI; un menu uguale per tutti offre cose senza senso (tinteggio al litro, materiale a ore). Si tolgono solo quelle: un'unità mancante impedisce di scrivere la riga, una in più costa poco.
- **Scartato**: elenchi di unità separati per tipo; filtri più stretti (es. spesa senza m²: il ponteggio si noleggia a m²).

## 2026-12-10 — Nome Dexsite e marchio

- **Cosa**: l'app si chiama **Dexsite** (da "dexter", in latino la mano destra, abile, e da "site", il sopralluogo). Marchio: una "d" fatta dal pallino menta (il tasto Registra) e da un'asta dritta chiara, su piastrella grafite; scritta "dexsite" minuscola in Plus Jakarta Sans 800 con il pallino menta come puntino della i. Colori quelli dell'app: grafite `#0F1011` e menta `#2CC497`, più menta scura `#13805F` per il bianco (PDF, carta). Il pallino è sempre menta, anche se l'artigiano sceglie un altro accento. Nel PDF del cliente una riga piccola "Preparato con dexsite", accesa di base e spegnibile in Impostazioni › Documento PDF. Frase: "Parli in cantiere. Il preventivo è già scritto." Tavola del marchio: https://claude.ai/artifact/2g4xFojB9ZRqh9ZWGbgzNj
- **Perché**: scelto dall'utente tra nomi con "dex"; controllato il 2026-12-10: dexsite.it, .app, .io, .eu liberi (.com registrato dal 2019, non usato), nessun marchio con "dexsite" in TMview, nessuna app con questo nome nell'App Store. Dex all'inizio evita l'effetto "nome di farmaco" dei nomi che finiscono in -dex; "Dex" da solo è già usato da molti e non si potrebbe registrare. Il segno usa ciò che l'app fa davvero (il vocale) invece di un attrezzo disegnato; le tacche del metro sull'asta sono state tolte su richiesta dell'utente.
- **Scartato**: Sopradex e Cantidex (suonano da farmaco), Dexpilot (il "copilota" è il nome di moda degli strumenti AI), Dextra e Inspex (piacevano meno all'utente); varianti del segno con onda sonora, squadra, mirino, matita, d piena.
- **Attenzioni**: i nomi interni (cartella e repository, pacchetti, progetto Vercel e Supabase, `it.cantiere.prova` della prova Android) restano "cantiere" per ora; cosa resta da cambiare e quando in [notes/rebrand-dexsite.md](notes/rebrand-dexsite.md).

## 2026-12-10 — "Preparato con dexsite" sempre nel PDF, senza interruttore

- **Cosa**: la riga "Preparato con dexsite" in fondo al PDF c'è sempre; l'interruttore in Impostazioni › Documento PDF è tolto. Sostituisce la parte "accesa di base e spegnibile" di [Nome Dexsite e marchio](#2026-12-10--nome-dexsite-e-marchio). La colonna `profiles.pdf_brand` (già nel database) resta ma non è usata.
- **Perché**: scelta dell'utente: ogni preventivo che parte porta il nome davanti a un cliente che potrebbe essere un altro artigiano, ed è pubblicità gratuita; la riga è piccola, in fondo e non copre nulla.
- **Scartato**: interruttore per tutti; togliere la riga solo per chi paga (ha senso con un piano gratuito, che non c'è).
- **Attenzioni**: chi paga un abbonamento può non voler il nome di un altro sul suo documento. Se più di un tester lo chiede, si rimette l'interruttore (la colonna c'è già) invece di perdere il cliente.

## 2026-12-10 — Pareri: segnalazioni per mail, errori registrati da soli, voto una volta sola

- **Cosa**: in Impostazioni › Aiuto "Segnala un problema" e "Proponi un'idea": testo, screenshot facoltativo dalla galleria e, da soli, le ultime 10 schermate, gli errori recenti e il telefono; il messaggio si salva nella tabella `feedback` e arriva per mail (Resend) con risposta diretta all'artigiano. Gli errori che l'app vede (script, promesse, 5xx del server, pagine rotte) si registrano da soli in `app_errors`; la pagina di errore ha "Segnala il problema". Nell'app degli store, dopo uno screenshot fatto con i tasti, "Vuoi segnalare un problema?" con l'immagine della schermata presa dall'app. In Home, dal 3° preventivo inviato e una volta sola, "Ti trovi bene con Dexsite?": ogni risposta (su, giù, "Non ora") si salva; su apre il voto ufficiale dello store, giù apre il modulo. Pagina pubblica `/supporto` per le schede degli store. Dettagli in [docs/pareri](docs/pareri/README.md).
- **Perché**: lo screenshot lo fa l'artigiano con il telefono, che riprende tutto (anche tastiera, PDF, fotocamera); il percorso delle schermate dice dove era anche senza screenshot; gli errori registrati da soli coprono i problemi che nessuno segnala. Le app grandi (Google, WhatsApp, Instagram) fanno così e rispondono per mail: una casella dei messaggi dentro l'app è lavoro in più che per una persona sola non serve. Il voto con lo smistamento (contento → store, scontento → modulo) porta le critiche a noi prima che in una recensione, e i pollici contano quanti sono contenti anche senza recensione. L'app partirà dagli store: il modulo funziona già nel sito e si completa con i componenti nativi.
- **Scartato**: casella "I tuoi messaggi" con stati e risposte dentro l'app; WhatsApp (mostrerebbe il numero personale a tutti); domanda "la pagheresti?" dopo 14 giorni; screenshot fatto dall'app con un tasto in ogni schermata (su iPhone viene spesso sbagliato e non riprende PDF, fotocamera e tastiera); chat in tempo reale tipo Intercom.
- **Attenzioni**: il pop-up dopo lo screenshot funziona su Android da 14 in su e su iPhone; sugli Android più vecchi resta solo il tasto. I componenti nativi stanno nella prova `apps/mobile` (fuori dal repo): vanno portati nel guscio alla tappa 9b insieme al pacchetto del voto (`@capacitor-community/in-app-review`). Senza `RESEND_API_KEY` e `FEEDBACK_EMAIL_TO` non arriva nessuna mail e i messaggi si leggono solo da Supabase.

## 2026-12-10 — Marchio all'ingresso e nei momenti vuoti, non nelle schermate di lavoro

- **Cosa**: il marchio Dexsite si vede in Accedi (titolo "Bentornato" se dal telefono si è già entrati), in Registrati ("Benvenuto in Dexsite"), nel benvenuto della guida, nelle schermate vuote alla prima volta (Home, Clienti, Attività, Listino) e in fondo alle Impostazioni (scritta, versione, link Assistenza, Privacy, Condizioni). In Home accanto al nome dell'impresa va il logo dell'artigiano. Sopralluogo, registrazione, preventivo, listino pieno, clienti e attività restano senza marchio. Dettagli in [docs/aspetto](docs/aspetto/README.md).
- **Perché**: l'utente vedeva il marchio solo nell'icona. Le app fatte bene lo mostrano all'ingresso, nei momenti vuoti e nelle conferme; nelle schermate di lavoro mettono al centro l'utente: un logo su ogni pagina ruba spazio sul telefono e sembra amatoriale. In Home conta l'identità dell'artigiano (nome e logo dell'impresa), non la nostra.
- **Scartato**: logo in alto su ogni schermata; il marchio al posto della spunta in "Ricevuto, grazie" e del triangolo nella pagina di errore (le icone di stato si capiscono meglio); frasi di marketing e punti esclamativi.
- **Attenzioni**: "Bentornato" dipende da un segno nel telefono (`localStorage`): su un telefono nuovo o dopo aver cancellato i dati del sito torna "Accedi". Restano da fare la schermata di apertura dell'app degli store (tappa 9b) e le mail di conferma con il marchio (con il dominio).

## 2026-12-10 — Saluto in Home con il nome dell'artigiano

- **Cosa**: campo facoltativo "Il tuo nome" in Dati dell'impresa (`profiles.first_name`); in Home il saluto diventa "Buongiorno, Marco", e sotto resta in grande il nome dell'impresa con il suo logo. Senza nome resta "Buongiorno".
- **Perché**: il saluto è rivolto a una persona, non a una ragione sociale; il nome dell'impresa resta il titolo perché dice in quale account si è ed è quello che va sui preventivi.
- **Scartato**: nome chiesto in registrazione (un campo in più all'ingresso fa perdere qualcuno); nome al posto del nome dell'impresa; nome e cognome ("Buongiorno, Rossi" suona da ufficio).

## 2026-12-10 — Nome e cognome chiesti in registrazione

- **Cosa**: la registrazione chiede nome e cognome (obbligatori, affiancati) prima del nome dell'impresa; finiscono nel profilo (`first_name`, `last_name`) e si cambiano in Dati dell'impresa. Sostituisce la parte "Scartato: nome chiesto in registrazione" di [Saluto in Home con il nome dell'artigiano](#2026-12-10--saluto-in-home-con-il-nome-dellartigiano). Il saluto in Home usa solo il nome.
- **Perché**: scelta dell'utente: sapere chi c'è dietro ogni account (assistenza, fatture, rapporto con i tester) vale un campo in più all'ingresso.
- **Attenzioni**: gli account creati prima non hanno nome: vedono solo "Buongiorno" finché non lo scrivono in Dati dell'impresa.

## 2026-12-10 — Mail con Resend dal sottodominio mail.dexsite.it

- **Cosa**: tutte le mail automatiche (segnalazioni dei Pareri, conferma dell'account, password dimenticata) partono da Resend con mittente `Dexsite <noreply@mail.dexsite.it>`, regione UE. Il dominio è verificato con quattro righe DNS su Aruba (DKIM e SPF TXT, CNAME, MX su `send.mail` aggiunto da "Record MX › Aggiungi su sottodominio", senza toccare l'MX di Aruba di `@`). Due chiavi solo-invio limitate al dominio: una su Vercel per l'app, una nell'SMTP di Supabase Auth. Segnalazioni e contatto pubblico vanno a `info@dexsite.it`, l'unica casella vera.
- **Perché**: un sottodominio separa la reputazione delle mail automatiche da quella della posta di info@; chiavi limitate all'invio riducono il danno se una finisce fuori; le mail di accesso con mittente Dexsite al posto del servizio di prova di Supabase (mittente generico, pochi invii all'ora).
- **Scartato**: mittente su `dexsite.it` diretto; caselle dedicate (segnalazioni@, supporto@); "Sostituisci record" MX di Aruba (avrebbe spento la posta di info@).
- **Attenzioni**: i testi delle mail di Supabase sono ancora quelli di base in inglese.

## 2026-12-10 — Mail di accesso in italiano con il marchio

- **Cosa**: modelli delle email di Supabase Auth (conferma, password dimenticata, cambio email, avviso di password cambiata) scritti in italiano con il marchio Dexsite, in `supabase/templates/`, incollati a mano nel pannello di Supabase. Dettagli in [docs/auth](docs/auth/README.md). Supera la nota "testi ancora in inglese" di [Mail con Resend dal sottodominio mail.dexsite.it](#2026-12-10--mail-con-resend-dal-sottodominio-maildexsiteit).
- **Perché**: è la prima cosa che un artigiano riceve da Dexsite; il testo di base di Supabase è in inglese e senza marchio. L'avviso di password cambiata è una protezione in più a costo zero.
- **Scartato**: modelli dentro Resend inviati dal codice (servirebbe rifare l'invio delle mail di accesso, che oggi fa Supabase); `config push` della CLI di Supabase per caricarli (riscriverebbe tutte le impostazioni Auth dal file locale); logo in SVG (molti programmi di posta non lo mostrano: si usa l'icona PNG dell'app).
- **Attenzioni**: il logo arriva da `cantiere-fawn.vercel.app/icon`; con un dominio nuovo del sito va cambiato nei modelli e reincollato.

## 2026-12-10 — Mail di accesso su fondo Grafite

- **Cosa**: i modelli delle mail di accesso passano dal fondo bianco al fondo Grafite dell'app (riquadro scuro, testo chiaro, pulsante e link menta). Aggiorna l'aspetto di [Mail di accesso in italiano con il marchio](#2026-12-10--mail-di-accesso-in-italiano-con-il-marchio).
- **Perché**: scelta dell'utente: la mail deve sembrare Dexsite, come l'app che l'artigiano ha appena aperto.
- **Attenzioni**: qualche programma di posta in modalità chiara può schiarire o invertire i colori; testo e fondo hanno contrasto alto, quindi la mail resta leggibile.

## 2026-12-10 — Partenza dagli store: prova con TestFlight e test chiuso, lancio pubblico con i pagamenti

- **Cosa**: i tester della prova gratuita installano l'app dagli store, con i canali di prova: TestFlight su iPhone (link pubblico) e test chiuso di Google Play su Android. La pubblicazione per tutti arriva insieme ai pagamenti veri. Nuovo ordine: 9a prova di fattibilità → 9b guscio e build → 9t canali di prova (nuova) → 10 prova gratuita → 11 pagamenti veri, con dentro l'acquisto nell'app (ex 9c) → 12 lancio pubblico (ex 9d) → 13 Invita un collega fase 2. Account sviluppatore Apple e Google a nome dell'utente come persona fisica. Sostituisce l'ordine "tappa 10, tappa 11, poi pubblicazione negli store (9c-9d)" di [Prova gratuita prima della partita IVA, poi forfettario](#2026-12-10--prova-gratuita-prima-della-partita-iva-poi-forfettario) e chiude l'"Aperto" sull'intestatario di [App negli store (Android e iPhone) con Capacitor](#2026-12-09--app-negli-store-android-e-iphone-con-capacitor-dopo-una-prova-di-fattibilità) per gli account sviluppatore.
- **Perché**: l'utente vuole partire dagli store. La versione sito su iPhone è proprio il punto debole per cui si è scelta l'app: provarla con i tester sul sito proverebbe la cosa sbagliata. Per gli account personali nuovi Google chiede comunque un test chiuso con circa 12 tester per 14 giorni prima di pubblicare (da verificare sul testo ufficiale): la prova gratuita lo soddisfa. TestFlight fa vedere presto se Apple accetta un'app che apre il sito. Pubblicare per tutti prima dei pagamenti vorrebbe dire revisione completa senza un modello di business e passare poi gli utenti di un'app pubblica agli abbonamenti. Persona fisica perché coerente con la ditta individuale in forfettario.
- **Scartato**: prova gratuita sul sito e store dopo (prova la cosa sbagliata); pubblicazione per tutti subito, gratis (vedi sopra); account a nome di una società (non esiste).
- **Attenzioni**: il nome dell'utente compare come venditore negli store; come si fatturano gli incassi di Apple e Google va chiarito col commercialista alla tappa 11.

## 2026-12-10 — Modulo Inviti: "Invita un collega" prima senza premi, poi un mese gratis

- **Cosa**: nuovo modulo Inviti. Fase 1 (dentro la tappa 10): ogni artigiano ha un link personale da condividere dal telefono, in Impostazioni e una sola volta dopo il primo preventivo inviato; il link apre una pagina del sito che tiene il codice e porta a registrazione e download; si salva chi ha invitato chi, senza premi. Fase 2 (tappa 13, con i primi abbonati): "un mese gratis a te e al collega" quando il collega paga il primo mese, dato con i permessi in regalo di RevenueCat (valgono con Apple, Google e Stripe), fino a 12 mesi accumulati, niente premio tra account con la stessa carta o lo stesso telefono; valgono anche gli inviti della fase 1.
- **Perché**: gli artigiani lavorano in rete (imbianchino, elettricista, idraulico si passano i lavori): il passaparola è il canale più economico. Oggi non c'è niente da regalare (prova gratuita, pagamenti spenti) e un premio alla registrazione si imbroglia con account finti; il premio da tutte e due le parti al primo pagamento è lo schema che funziona (Dropbox, Revolut). Il codice passa dal sito perché seguirlo attraverso l'installazione dallo store è complicato. La fase 1 aiuta anche a trovare i tester che Google chiede.
- **Scartato**: premi in soldi (tasse e complicazioni); punti e livelli (troppo da costruire e mantenere per una persona); codici offerta degli store gestiti a mano; premio alla registrazione o al primo preventivo (si imbroglia).
- **Struttura**: modulo nuovo aggiunto con una revisione della mappa (PROJECT, ROADMAP). Diverso da team e ruoli (più persone nello stesso account), che restano rimandati.

## 2026-12-10 — Navigazione fluida: schermate sul telefono, dati in memoria sul telefono

- **Cosa**: le schermate dell'app non si costruiscono più sul server a ogni tocco. Le disegna il telefono e legge i dati direttamente da Supabase (protetti dalle RLS già presenti su ogni tabella); gli ultimi dati restano salvati sul telefono con TanStack Query, anche dopo la chiusura dell'app: si apre una schermata e compare subito con quello che c'era, poi si aggiorna da sola in sottofondo se qualcosa è cambiato. Le modifiche cambiano subito la schermata e il salvataggio parte in sottofondo (le scritture partono già dal telefono). Restano sul server solo i lavori che lo richiedono: trascrizione, AI, PDF, Stripe, mail, geocodifica (le rotte `/api`). Alla primissima apertura su un telefono nuovo si vede il marchio, mai schede grigie vuote. Nuova tappa 9-0 prima della 9a. Sostituisce, nella voce [Stack e provider AI](#2026-12-01--stack-e-provider-ai-nextjs--supabase-deepgram-openai), la lettura dei dati nelle pagine costruite dal server; Next.js e Supabase restano. La memoria di 30 secondi del router (`staleTimes.dynamic`, commit 7e79ae5) è una toppa temporanea che questa tappa rende inutile.
- **Perché**: a ogni tocco il telefono aspettava il server (Vercel e Supabase sono tutti e due a Francoforte: l'attesa è il viaggio e la costruzione della pagina, non la distanza) e nel frattempo compariva la sagoma a schede grigie. L'utente la trova brutta anche una volta sola e le sue altre app, con schermate e dati sul telefono, sono fluide. Le app native sono fluide per lo stesso motivo, non perché native. Il passaggio costa poco: le scritture sono già sul telefono e le funzioni che leggono i dati ricevono già il client Supabase, quindi si spostano senza riscriverle. Con i dati sul telefono la tappa 9a può valutare davvero "l'app contiene i file" e non solo "apre il sito".
- **Scartato**: caricare in anticipo le pagine dal server con `"use cache: private"` (copre solo le 4 schermate della barra, dipende da una funzione recente di Next.js, la sagoma resta come riserva); database completo sul telefono con sincronizzazione per lavorare tutto offline (PowerSync e simili: troppo per una persona oggi, questa scelta non lo esclude); aspettare l'app degli store (con "apre il sito online" il problema resterebbe identico).
- **Attenzioni**: i dati salvati sul telefono vanno cancellati all'uscita dall'account. Lo stato dei vocali in elaborazione deve aggiornarsi da solo (controllo periodico o Realtime di Supabase), come oggi. Si costruisce a pezzi provati sul telefono: barra in basso (Home, Attività, Clienti, Listino), scheda del sopralluogo, Impostazioni.

## 2026-12-11 — Memoria sul telefono: righe del database, 500 sopralluoghi, banner sul server

- **Cosa**: costruendo il pezzo 1 della tappa 9-0 ([docs/memoria](docs/memoria/README.md)): in memoria si tengono le righe del database, non i conti, che si rifanno a ogni disegno con l'ora di adesso; Home, Attività e Clienti condividono la stessa lettura di 500 sopralluoghi con le loro righe (prima 60, 200 e 500 secondo la pagina) e la ricerca in Home trova tra questi; il banner della prova resta costruito dal server; in attesa senza dati niente per 400 ms, poi il marchio tenue. Completa [Navigazione fluida](#2026-12-10--navigazione-fluida-schermate-sul-telefono-dati-in-memoria-sul-telefono).
- **Perché**: con i conti salvati, scadenze e "Da sollecitare" sarebbero rimasti fermi all'ora del salvataggio. Una lettura sola fa sì che aprire una schermata prepari anche le altre. Il banner dipende da un'impostazione che esiste solo sul server (`BILLING_ENABLED`) e quando non serve non mostra niente. Un vuoto brevissimo non si nota, una sagoma sì.
- **Scartato**: letture diverse per ogni schermata (tre attese invece di una); spostare l'impostazione del banner sul telefono (oggi è spento).
- **Attenzioni**: oltre qualche centinaio di sopralluoghi la lettura va alleggerita (meno colonne o a pagine).

## 2026-12-11 — Logo dentro la scritta: la d di dexsite è il marchio

- **Cosa**: dove compaiono insieme, logo e nome non stanno più uno sopra l'altro: la scritta "dexsite" ha come "d" il segno del marchio (pallino menta e asta, senza piastrella), con il pallino alto quanto le minuscole e attaccato all'asta. Accedi, Registrati ("Benvenuto in" e a capo la scritta) e il benvenuto della guida mostrano solo la scritta; il logo da solo resta nelle icone dell'app, nelle schermate vuote e nell'attesa, dove il nome non c'è. Completa [Nome Dexsite e marchio](#2026-12-10--nome-dexsite-e-marchio) e [Marchio all'ingresso e nei momenti vuoti](#2026-12-10--marchio-allingresso-e-nei-momenti-vuoti-non-nelle-schermate-di-lavoro). Dettagli in [docs/aspetto](docs/aspetto/README.md).
- **Perché**: richiesta dell'utente: logo e nome sono un pezzo unico, e la "d" del logo è già una lettera. Con le misure della piastrella (pallino piccolo e staccato) dentro la parola si leggeva ".lexsite", per questo nella scritta il pallino è più grande e tocca l'asta.
- **Scartato**: piastrella grafite davanti a "exsite" (sembra un'icona accanto a una parola, non una lettera); logo sopra e nome sotto, com'era.
- **Attenzioni**: la riga "Preparato con dexsite" del PDF resta testo semplice, il PDF del cliente è neutro.

## 2026-12-11 — Schede preparate in anticipo, senza scrivere niente

- **Cosa**: pezzo 2 della tappa 9-0 ([docs/memoria](docs/memoria/README.md)). La Home prepara in sottofondo le schede dei 10 lavori più recenti e la scheda del cliente quelle dei suoi lavori; appena il dito si appoggia su una riga parte la sua scheda. La lettura della scheda non scrive mai: il preventivo, che prima nasceva al caricamento della pagina, nasce solo quando la scheda si apre davvero. La scheda del cliente non ha una lettura propria: l'elenco Clienti legge già tutte le colonne che le servono. I link di audio e foto restano solo in memoria e si rinnovano ogni 5 minuti. Completa [Memoria sul telefono](#2026-12-11--memoria-sul-telefono-righe-del-database-500-sopralluoghi-banner-sul-server).
- **Perché**: le schede sono decine; la memoria da sola le rende veloci solo dalla seconda apertura, e l'utente non vuole vedere la sagoma neanche una volta. Dieci letture in più all'apertura della Home, solo per le schede non già fresche, costano poco a questa scala. Creare il preventivo durante la preparazione avrebbe riempito il database di preventivi mai aperti e mostrato il PDF in Home per lavori mai guardati.
- **Scartato**: disegnare la scheda subito con i dati parziali della Home e completarla dopo (salti visibili quando arrivano vocali, foto e listino); preparare tutte le schede (troppe letture).

## 2026-12-11 — Un segno solo: pallino al pelo dell'asta, uguale in logo e scritta

- **Cosa**: il marchio ha un solo disegno, usato dalla piastrella (icone dell'app, schermate vuote, attesa) e dalla d della scritta: pallino menta alto quanto le minuscole (diametro 29 su griglia 64) che tocca l'asta esattamente sul bordo, senza stacco e senza sovrapporsi. Sostituisce le misure del logo di [Nome Dexsite e marchio](#2026-12-10--nome-dexsite-e-marchio) (pallino 22 con stacco 2) e il pallino della scritta di [Logo dentro la scritta](#2026-12-11--logo-dentro-la-scritta-la-d-di-dexsite-è-il-marchio) (che entrava nell'asta di 1). Variante "F" della tavola https://claude.ai/artifact/J13EFj3yRjxDQPeKfzpL75
- **Perché**: l'utente voleva la scritta il più vicina possibile al logo vero. Con le misure del logo dentro la parola si leggeva ".lexsite", con lo stacco "olexite", sovrapposto non piaceva; al pelo si legge "d" e il segno è uno solo ovunque.
- **Scartato**: E (stacco del logo, si legge "olexite"), G (al pelo con pallino 26, meno "d"), A (sovrapposto), D (misure del logo di prima).
- **Attenzioni**: `favicon.ico` ha solo il pallino su grafite e resta com'è. Le icone dell'app degli store, quando si generano (tappa 9), vanno prese da `icon.tsx` con le misure nuove.

## 2026-12-11 — Navigazione fluida completata: Abbonamento sul server, niente più sagoma

- **Cosa**: pezzo 3 della tappa 9-0 ([docs/memoria](docs/memoria/README.md)): Impostazioni con le sue pagine, Statistiche e Nuovo cliente disegnate sul telefono; Impostazioni e sottopagine leggono un solo profilo, preparato dalla Home. Le pagine dell'Abbonamento restano costruite dal server e mentre aspettano mostrano il marchio. Tolti la sagoma delle pagine (`PageSkeleton`) e la memoria di 30 secondi del router (`staleTimes.dynamic`, commit 7e79ae5), come previsto da [Navigazione fluida](#2026-12-10--navigazione-fluida-schermate-sul-telefono-dati-in-memoria-sul-telefono). Resta l'animazione nel riquadro "Sto leggendo il vocale…", che mostra un lavoro vero dell'AI.
- **Perché**: l'Abbonamento parla con Stripe con chiavi segrete, che sul telefono non possono stare, ed è spento durante la prova gratuita; spostarlo voleva dire una rotta `/api` in più per pagine che quasi nessuno apre. Senza la memoria del router quelle pagine mostrano a ogni apertura lo stato fresco da Stripe.
- **Scartato**: rotta `/api` per lo stato dell'abbonamento (lavoro senza beneficio oggi); tenere la memoria di 30 secondi (inutile per le pagine dal telefono, dannosa per lo stato di Stripe).

## 2026-12-11 — Due temi fissi, Grafite e Chiaro, con il tasto sole/luna

- **Cosa**: l'aspetto non si personalizza più. Restano due temi: **Grafite** (quello di sempre, predefinito) e **Chiaro "grafite di giorno"**: fondo grigio chiaro, riquadri quasi bianchi, testo grafite, e i pezzi "ancora" (barra in basso, barra del sopralluogo, riquadri in evidenza, striscia del mese in Home) che restano grafite con la menta viva sopra. L'accento è sempre menta. Il tema si cambia con un tasto tondo sole/luna accanto all'ingranaggio nelle pagine principali; via la pagina Impostazioni → Aspetto, gli accenti, "Il tuo colore", Ardesia e Notte (chi li aveva passa a Grafite; colonna `theme_accent` eliminata). Sostituisce la parte sull'aspetto di [Nuova interfaccia e aspetto scelto dall'artigiano, prima del PDF](#2026-12-06--nuova-interfaccia-e-aspetto-scelto-dallartigiano-prima-del-pdf); il resto di quella decisione resta. Dettagli in [docs/aspetto](docs/aspetto/README.md).
- **Perché**: scelta dell'utente: la mappa grafite-menta è l'identità di Dexsite e va tenuta anche di giorno; due temi bastano e si cambiano con un tocco, senza una pagina apposta. Tra quattro chiari disegnati ([tavola](https://claude.ai/artifact/6zjus86mrYjMd5U8AUbjdX)) l'utente ha scelto "Grafite di giorno": il primo chiaro (bianco puro e menta piena ovunque) era "un pugno in un occhio".
- **Scartato**: chiaro bianco puro con menta piena; Cemento (grigi opachi), Nebbia (grigio medio), Carta (bianco caldo); menta più scura per i pulsanti nel Chiaro (passa la regola di contrasto ma è meno Dexsite); seguire il tema del telefono (più semplice un tasto e una scelta salvata).
- **Attenzioni**: nel Chiaro il pulsante menta sul fondo chiaro ha contrasto 1,9 (la regola per i pulsanti chiede 3): eccezione voluta e scritta nei test, il pulsante si riconosce dalla scritta grafite. Un pezzo nuovo che deve restare grafite nel Chiaro usa `.tile.hero` o `.tile.anchor`.

## 2026-12-11 — Ambiente di prova: secondo progetto Supabase gratuito e anteprime di Vercel

- **Cosa**: le prove non toccano più la produzione. Il database di prova è un secondo progetto Supabase gratuito, `dexsite-prova`, con le stesse migrazioni. Le variabili "Preview" di Vercel puntano a quel database, quindi ogni branch ha il suo indirizzo di anteprima sui dati di prova. Nell'app compare la striscia PROVA. Nelle anteprime mancano mail, Stripe, chiave di servizio e Google Maps. Il flusso di lavoro cambia ([CLAUDE.md](CLAUDE.md)):
  - commit e push sul branch prima dello STOP 2, e la prova si fa sull'anteprima;
  - migrazioni prima sul database di prova;
  - dopo il via, migrazioni sul database vero, confronto dello schema e unione in `main`.

  Dettagli in [docs/ambiente](docs/ambiente/README.md). Fatto prima dei tester della 9t.
- **Perché**: con utenti veri un errore o una migrazione a metà li toccherebbe subito. Il piano gratuito permette un secondo progetto attivo, quindi il costo è zero. Prima le anteprime di Vercel usavano il database vero: ora non più, e se un'anteprima finisse di nuovo sul database vero lo direbbe una striscia grande.
- **Scartato**:
  - Branching di Supabase: un database per branch, ma con il piano a pagamento, circa 25 $ al mese più il consumo.
  - Copie dei dati veri nel database di prova, per la privacy.
  - Un servizio di invio mail sul database di prova: per ora la posta standard di Supabase basta, perché la prova la fa solo l'utente.
- **Attenzioni**:
  - Il progetto gratuito va in pausa dopo 7 giorni senza uso.
  - Lo schema va tenuto allineato a mano, con il confronto delle impronte descritto nel README.
  - Le anteprime sono protette da Vercel.

## 2026-12-11 — L'app su app.dexsite.it, dexsite.it libero per la presentazione

- **Cosa**: l'app sta su `https://app.dexsite.it`. `dexsite.it` e `www.dexsite.it` rinviano lì (308) finché non c'è una pagina di presentazione; anche il vecchio `cantiere-fawn.vercel.app` rinvia lì, tenendo la pagina. Dominio comprato su Aruba, DNS su Aruba (record A verso Vercel), posta di `info@dexsite.it` invariata. Progetto Vercel e progetto Supabase di produzione rinominati `dexsite` (l'id di Supabase non cambia). Supabase: Site URL e indirizzi di ritorno sul nuovo dominio, modelli email col logo da `app.dexsite.it/icon`. Dettagli in [docs/fondamenta](docs/fondamenta/README.md) e [docs/auth](docs/auth/README.md).
- **Perché**: l'indirizzo dell'app non deve più cambiare: chi l'ha sulla schermata Home dovrebbe toglierla e rimetterla, perdendo tema e vocali in coda. Con l'app su un sottodominio, il dominio principale resta per la pagina che spiega Dexsite.
- **Scartato**: l'app direttamente su `dexsite.it` (poi la presentazione andrebbe altrove, o l'app dovrebbe spostarsi); `dexsite.vercel.app` come passaggio intermedio (un cambio di indirizzo in più); spostare i DNS su Vercel (la posta di Aruba va lasciata dov'è).
- **Attenzioni**: i record A su Aruba puntano a `76.76.21.21`; niente record AAAA su `@` e `www`, altrimenti chi usa IPv6 finisce sulla pagina di Aruba. I record MX non si toccano.

## 2026-12-11 — Filo attorno al pallino nella d della scritta

- **Cosa**: nella scritta "dexsite" la d ha un filo del colore dell'asta (scuro su chiaro, chiaro su scuro) attorno al pallino menta, che si salda all'asta: pallino e asta diventano un pezzo solo. Il marchio da solo (piastrella, icone dell'app, favicon, schermate vuote, attesa) resta senza filo. Modifica [Un segno solo: pallino al pelo dell'asta, uguale in logo e scritta](#2026-12-11--un-segno-solo-pallino-al-pelo-dellasta-uguale-in-logo-e-scritta): pallino e asta hanno ancora le stesse misure, ma la scritta aggiunge il filo. Variante "F4 · Contorno" della tavola https://claude.ai/artifact/UBLC4t9EtSa9vz7VEfzoyu
- **Perché**: all'utente la scritta sembrava ancora ".lexsite" o "olexsite": un cerchio pieno di un altro colore, in mezzo alle lettere, si legge come un punto. Il filo lo lega all'asta e la d torna a leggersi d, tenendo il pallino pieno che all'utente piace. Da solo il marchio non ha lettere attorno e si legge come simbolo; il filo nelle icone piccole sarebbe solo una sbavatura.
- **Scartato**: pancia ad anello vuoto (menta, scura, tutta menta, scura col pallino dentro: B, C, D, E della tavola), perché l'utente vuole il pallino pieno; spalla in cima, trattino in mezzo e arco sopra (F1, F2, F3).

## 2026-12-11 — Frase del marchio: "Un vocale in cantiere. Il preventivo è pronto."

- **Cosa**: la frase di Dexsite diventa "Un vocale in cantiere. Il preventivo è pronto." e sostituisce quella decisa in [Nome Dexsite e marchio](#2026-12-10--nome-dexsite-e-marchio) ("Parli in cantiere. Il preventivo è già scritto."). Vale ovunque compare: pagina Accedi, pagina di presentazione (titolo, fondo, titolo della scheda del browser, anteprima quando si condivide il link).
- **Perché**: "scritto" fa pensare a un testo, mentre all'artigiano serve il preventivo da mandare, con prezzi, totale e PDF; "pronto" dice questo. "Un vocale" mette davanti il gesto, semplice e già noto (come su WhatsApp).
- **Scartato**: "Esci col preventivo pronto" e "Il preventivo è già pronto" (scelta dell'utente fra le varianti); "Il preventivo si scrive da solo" (promette troppo: le righe si controllano); "in un minuto" (suona da pubblicità).

## 2026-12-11 — Pagina di presentazione: titolo per Google e indirizzo unico

- **Cosa**: il titolo della scheda del browser (quello che Google mostra nei risultati) diventa "Dexsite · L'app per i preventivi in cantiere, a voce"; la frase del marchio resta nella pagina, nel fondo e nell'anteprima quando si condivide il link. Cambia solo questa parte di [Frase del marchio](#2026-12-11--frase-del-marchio-un-vocale-in-cantiere-il-preventivo-è-pronto). Su Google conta solo dexsite.it: ogni altro indirizzo (app.dexsite.it, anteprime) risponde "non indicizzare". La pagina porta i dati per i motori di ricerca (impresa, app, domande) presi dagli stessi testi che si leggono.
- **Perché**: chi cerca scrive "app preventivi", "preventivi edili", non la frase del marchio; il titolo è il punto che pesa di più. Due indirizzi con la stessa pagina si fanno concorrenza.
- **Scartato**: mettere le parole di ricerca nel titolo grande della pagina (si perde la frase scelta); prezzi o valutazioni nei dati per Google (la pagina non li mostra).

## 2026-12-11 — Pagina di presentazione su dexsite.it

- **Cosa**: la pagina pubblica sta nello stesso progetto Next dell'app (rotta `/sito`); il proxy la mostra su `dexsite.it` e manda le pagine dell'app su `app.dexsite.it`. È scritta come se l'app fosse già negli store e resta nascosta (dexsite.it rimanda all'app) fino al lancio. Niente prezzi: "30 giorni gratis" e un abbonamento unico, mensile o annuale, scelto dall'app. Il telefono mostra la scheda vera dell'app (iframe di `/sito/demo` con le stesse classi e gli stessi formattatori, dati inventati), con l'unica differenza delle parole che compaiono mentre si registra. "Prova gratis" porta allo store giusto dal telefono e alla registrazione dal computer. Badge ufficiali di Apple e Google.
- **Perché**: un progetto solo vuol dire un deploy, un marchio, un tema; un telefono disegnato a parte sarebbe diverso dall'app e farebbe ridere chi poi la scarica. I prezzi cambieranno con la partita IVA e gli store (tappa 11): sulla pagina invecchierebbero. Dal telefono la strada è lo store, dal computer il browser.
- **Scartato**: sito separato (es. Framer, Webflow); video registrato della scena (pesante, da rifare a ogni cambio di grafica); pulsanti degli store disegnati da noi (Apple e Google non lo permettono); prezzi sulla pagina (per ora).
- **Da tenere d'occhio**: Stripe, per attivare i pagamenti dal sito, chiede che la pagina dica cosa si vende e a quanto: alla tappa 11 i prezzi andranno almeno in una pagina pubblica.

## 2026-12-11 — Pagina di presentazione online prima degli store

- **Cosa**: `dexsite.it` mostra la pagina da subito, non dal lancio negli store (cambia la parte "resta nascosta fino al lancio" di [Pagina di presentazione su dexsite.it](#2026-12-11--pagina-di-presentazione-su-dexsiteit)). Un interruttore per store (`STORES_LIVE` in `links.ts`) decide se mostrarne il badge e se "Prova gratis" da quel telefono apre lo store; spento, porta alla registrazione nel browser, che funziona già. `www.dexsite.it` rimanda a `dexsite.it`.
- **Perché**: Google impiega settimane a conoscere un sito nuovo: prima parte, prima arriva gente al lancio. Nel frattempo la pagina porta già a registrarsi nell'app web. Link a store senza app sarebbero rotti.
- **Scartato**: aspettare il lancio negli store; mostrare i badge con "presto disponibile" (sembra un prodotto non finito).

## 2026-12-11 — Pagina di presentazione online insieme agli store

- **Cosa**: sostituisce [Pagina di presentazione online prima degli store](#2026-12-11--pagina-di-presentazione-online-prima-degli-store): `dexsite.it` resta un rimando all'app e la pagina si accende al lancio negli store, tutto insieme (scelta dell'utente). Il rimando su Vercel è stato rimesso lo stesso giorno. Restano l'interruttore `STORES_LIVE` e uno script (`apps/web/scripts/sito-online.sh on|off`) per accendere e spegnere la pagina in un passo.
- **Perché**: il lancio è un momento solo, con sito e app pronti; una pagina che manda a registrarsi nel browser prima degli store anticipa un'esperienza che non è quella pensata.

## 2026-12-11 — Sito e app web online da subito, store quando ci sono

- **Cosa**: sostituisce [Pagina di presentazione online insieme agli store](#2026-12-11--pagina-di-presentazione-online-insieme-agli-store), nata da un malinteso: l'utente intendeva che sito e app web vanno online insieme, prima degli store. Quindi da oggi `dexsite.it` è il sito (`www.dexsite.it` rimanda lì) e `app.dexsite.it` l'app, come se il lancio fosse oggi. Gli store si accendono uno alla volta con `STORES_LIVE` quando le app sono pubbliche. Vale di nuovo quanto deciso in [Pagina di presentazione online prima degli store](#2026-12-11--pagina-di-presentazione-online-prima-degli-store).
- **Perché**: un indirizzo per il sito e uno per l'app, fissi da subito; Google comincia a conoscere il sito prima del lancio negli store.

## 2026-12-11 — Sito: frasi della versione di prova finché non ci sono gli abbonamenti

- **Cosa**: finché gli abbonamenti sono spenti, la pagina dice "Gratis durante la prova", senza carta, e promette un avviso almeno due settimane prima che arrivino gli abbonamenti; spariscono fattura, disdetta e "30 giorni". Le frasi delle due fasi stanno in `offer.ts`, scelte da `OFFER` in `links.ts`; si passa ad `"abbonamento"` alla tappa 11, insieme a `BILLING_ENABLED`.
- **Perché**: chi si registra oggi deve trovare nell'app quello che ha letto sul sito. L'avviso di due settimane è lo stesso già previsto per i tester alla tappa 11.
- **Scartato**: lasciare le frasi del lancio con gli abbonamenti (promesse false oggi); scrivere "beta" (suona da prodotto non finito).

## 2026-12-11 — Sito solo per la versione di prova

- **Cosa**: sostituisce [Sito: frasi della versione di prova finché non ci sono gli abbonamenti](#2026-12-11--sito-frasi-della-versione-di-prova-finché-non-ci-sono-gli-abbonamenti) e la parte su "30 giorni gratis e abbonamento unico" di [Pagina di presentazione su dexsite.it](#2026-12-11--pagina-di-presentazione-su-dexsiteit). La pagina parla solo della versione di prova di oggi (gratis, senza carta, avviso almeno due settimane prima degli abbonamenti); niente interruttore con le frasi degli abbonamenti già pronte. Alla tappa 11 le parti su prezzo e abbonamento si riscrivono (scelta dell'utente).
- **Perché**: una pagina sola, semplice, che dice quello che c'è; le frasi degli abbonamenti scritte oggi invecchierebbero prima di servire (prezzi, store, condizioni cambieranno).

## 2026-12-11 — Al massimo 40 vocali elaborati al giorno per account

- **Cosa**: ogni account elabora (trascrizione + AI) al massimo 40 vocali al giorno, giorno italiano. Oltre il tetto il vocale resta salvato in errore con il motivo e si elabora con Riprova dal giorno dopo; ogni volta resta una riga in `app_errors`. `VOICE_DAILY_LIMIT` lo cambia (anteprime). Dettagli in [docs/documento](docs/documento/README.md).
- **Perché**: protegge dai costi di Deepgram e OpenAI se qualcuno ne abusa; 40 è molto sopra un giorno di sopralluoghi normale, quindi chi lavora non lo tocca. Il vocale non si perde mai.


## 2026-12-11 — Monitoraggio: pannello unico su PostHog e costo di ogni vocale nel database

- **Cosa**: i numeri dell'app (registrati, attivi, percorso fino al preventivo, chi torna, abbonati, disdette, incasso) stanno in un pannello unico su PostHog, con i server in Europa; gli acquisti arrivano da RevenueCat, che copre store e Stripe. Dopo ogni vocale l'app salva nel database il consumo e il costo in euro di Deepgram e OpenAI, con `owner_id` e il vocale di origine: il database è la fonte vera, PostHog lo mostra accanto agli altri numeri per avere spesa e guadagno per utente. L'utente si identifica con il suo id, mai con la mail; registrazione delle sessioni spenta. Tetti di spesa sui pannelli dei provider. Niente Sentry: gli errori li registra già il modulo Pareri. Due parti: M1 con i tester (tappa 10), M2 con i pagamenti veri. Toglie "analytics" dalle cose rimandate in ROADMAP.
- **Perché**: un pannello fatto da noi costa giorni per numeri che PostHog calcola già (chi torna dopo qualche settimana, percorso); da soli, un pannello pronto è la scelta che non chiude porte. Il costo per utente va misurato con i tester, prima di fissare i prezzi della tappa 11.
- **Scartato**: pagina `/admin` nostra (più lavoro, da rifare quando cambiano le domande); guardare i pannelli di Stripe, RevenueCat, Supabase e dei provider uno per uno (nessuno sa il costo per utente).
- **Da tenere d'occhio**: i prezzi di Deepgram e OpenAI cambiano: il costo si calcola da tariffe in un punto solo. Il back-office con azioni sugli utenti resta rimandato.


## 2026-12-11 — Niente parole scritte durante la registrazione

- **Cosa**: durante la registrazione l'app mostra solo il timer, come oggi; il testo arriva dopo, con le righe. La prova delle parole dal vivo (collegamento Deepgram con chiave temporanea, testo sotto il timer) è stata costruita e provata sull'anteprima, poi scartata dall'utente: non è mai entrata in `main`; branch e anteprime sono cancellati. Chiude l'idea di `notes/trascrizione-dal-vivo.md`, tolta.
- **Perché**: nel riquadro di registrazione ci stanno poche parole; con un vocale lungo si vedono 3-4 parole che cambiano di continuo, e le parole provvisorie che si cancellano e si riscrivono disturbano invece di rassicurare. In più ogni vocale verrebbe trascritto due volte.
- **Scartato**: un riquadro più grande con tutto il testo (la registrazione deve restare una schermata semplice da usare in cantiere).
- **Conseguenze**: la chiave Deepgram su Vercel ora ha il ruolo Member (serviva per le chiavi temporanee); trascrive come prima.

## 2026-12-12 — Errori automatici su PostHog al posto di quelli fatti in casa

Sostituisce, solo per gli errori, la frase "Niente Sentry: gli errori li registra già il modulo Pareri" della voce [2026-12-11 — Monitoraggio: pannello unico su PostHog e costo di ogni vocale nel database](#2026-12-11--monitoraggio-pannello-unico-su-posthog-e-costo-di-ogni-vocale-nel-database). Il resto di quella voce resta valido.

- **Cosa**: gli errori che l'app incontra da sola si registrano con il controllo errori di PostHog (lo stesso progetto del pannello, server in Europa), che prende il posto di `ErrorCatcher` e della tabella `app_errors` del modulo Pareri. Copre il browser (errori di script, promesse rifiutate, pagine rotte) e il server (rotte `/api/` e lavori in sottofondo di trascrizione, estrazione e PDF, che oggi nessuno vede se il telefono non riceve l'errore). Il codice del sito si carica con le source map, così l'errore indica file e riga veri. Gli errori nuovi o che tornano arrivano per mail. I crash nativi dell'app degli store (Java su Android, Swift su iPhone) si leggono dalle console gratuite di Google Play e App Store Connect. "Segnala un problema" resta com'è: la pagina di errore continua ad aprirlo e allega il codice dell'errore di PostHog, così segnalazione e errore si ritrovano. Si fa nella M1, prima dei tester.
- **Perché**: quello fatto in casa non mostra dove si è rotto il codice in produzione (codice compresso, niente source map), non vede gli errori del server né i crash nativi, non avvisa nessuno (la tabella si guarda solo dal pannello di Supabase), scarta in silenzio oltre 10 errori a sessione e 100 al giorno, e sostituisce `window.fetch`, cosa fragile da mantenere. Un servizio fatto apposta risolve tutto questo con meno codice nostro. Tra PostHog e Sentry vince PostHog perché è già deciso per il pannello: un servizio in meno da configurare, da tenere d'occhio e da dichiarare nella privacy, e l'errore si vede accanto a cosa stava facendo l'utente. Il piano gratuito (100.000 errori al mese oggi) basta per anni.
- **Scartato**: tenere `app_errors` (motivi sopra); Sentry, più maturo sui crash nativi di Capacitor e sul server di Next.js, ma un secondo servizio per un vantaggio che le console degli store coprono già in parte.
- **Da tenere d'occhio**: la prima cosa da provare nella M1 è che PostHog dia errori leggibili dal server di Next.js con le source map. Se non li dà, si passa a Sentry (piano gratuito, pacchetto Capacitor con i crash nativi) con una nuova voce. Gli invii passano dal nostro dominio (proxy), altrimenti i blocchi pubblicità li fermano. Niente mail né testi dei vocali dentro gli errori: si toglie tutto prima dell'invio. `app_errors`, i suoi trigger e `ErrorCatcher` si tolgono solo dopo che PostHog riceve davvero gli errori in produzione.

## 2026-12-12 — Manodopera calcolata dall'app, una sola tariffa a ora

- **Cosa**: ogni voce è la cosa che si vende (il materiale abbinato al listino per oggetto, non per verbo: "sostituzione faretto" = Faretto) più un tempo facoltativo; l'app somma i tempi in una sola riga "Manodopera" e l'AI non crea più righe di manodopera. Il totale della manodopera si può scrivere a mano (ore, giornate o euro) o dire a voce ("in tutto", "per fare tutto") e vince sulla somma; se poi un vocale aggiunge ore, l'app avvisa con Aggiorna / Mantieni e non le aggiunge da sola. Una sola tariffa al cliente, a ora: una giornata vale 8 ore, una settimana 5 giornate, un mese 20 giornate; il tempo si mostra in giornate con le ore tra parentesi. Persone ("tre giorni in due") e tempo "al pezzo" li dice l'AI come indicazioni (`labor_people`, `labor_per_piece`) e il conto lo fa l'app. Ogni voce sceglie Solo fornitura, A parte (nella riga Manodopera) o Inclusa (nel prezzo della voce, con tariffa o importo propri, `labor_rate`). Il tipo "Manodopera" del listino si chiama "Lavoro": Manodopera è solo la riga calcolata. La scheda della voce diventa una pagina sola con i numeri in celle e il ricarico modificabile (che riscrive il prezzo di vendita, senza colonna nuova). Avvisi raccolti per voce, mai bloccanti.
- **Perché**: l'AI classificava "sostituzione faretto/presa" come manodopera e i prezzi del listino (Faretto, Presa come materiale) non si abbinavano mai. Due tariffe (ora e giornata) davano salti di prezzo: per l'utente 11 ore devono costare come 11 volte un'ora. I conti (persone × giorni, minuti × pezzi) l'AI li sbagliava; fatti dall'app sono sempre giusti. Mesi e settimane in ore confondono l'artigiano.
- **Scartato**: tariffa a giornata con sconto oltre le 8 ore (salto di prezzo); tempo tipico nella voce di listino (rimandato, vedi la "Resa" in ROADMAP); un totale scritto che si somma ai tempi delle voci (contato due volte).
- **Conseguenze**: colonne nuove `inspection_items.labor_qty`, `labor_unit`, `labor_included`, `labor_rate` e `inspections.labor_total_qty`, `labor_total_unit`, `labor_total_price`, `labor_seen_hours` (migrazioni `20261212120000_labor_time`, `20261212130000_labor_rate`). `daily_rate` e le righe `kind: labor` restano solo per i preventivi di prima. Prova con l'AI vera in `cantiere.eval.ts`. Dettagli in [preventivo](docs/preventivo/README.md#manodopera-calcolata).
