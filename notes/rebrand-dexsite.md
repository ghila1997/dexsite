# Rebrand Dexsite: cosa resta da cambiare

> Da fare, non ancora fatto. Il nome e il marchio sono decisi ("Nome Dexsite e marchio" in [DECISIONS.md](../DECISIONS.md)); nell'app sono già cambiati il 2026-12-10 (titoli delle pagine, Accedi, icone, favicon, manifest, testi, PDF, riga della fattura). Qui il resto, con il momento giusto per farlo, perché nulla resti col vecchio nome.

## Appena compri il dominio

- **dexsite.it comprato** (Aruba, DNS su Aruba). dexsite.app ancora da valutare. Il .com è preso.
- **Dominio sull'app (2026-12-11, in corso)**: l'app andrà su `app.dexsite.it`; `dexsite.it` resta per la futura pagina di presentazione. Su Vercel (progetto rinominato `dexsite`) sono aggiunti `app.dexsite.it`, e `dexsite.it` e `www.dexsite.it` con rinvio permanente (308) ad `app.dexsite.it`. Mancano i record DNS su Aruba: `A app 76.76.21.21`, `A @ 76.76.21.21`, `A www 76.76.21.21` (al posto di quelli attuali; i record MX della posta non si toccano). Quando `app.dexsite.it` risponde: rinvio di `cantiere-fawn.vercel.app` verso `app.dexsite.it`, Supabase URL, Google Maps, modelli email reincollati (nel repo puntano già ad `app.dexsite.it`, come `apps/mobile/capacitor.config.ts`), poi i documenti (`docs/auth`, `docs/fondamenta`, `docs/ambiente`).
- **Supabase › Authentication › URL**: Site URL e redirect URL col nuovo dominio, altrimenti i link delle email portano al vecchio indirizzo.
- **Email**: mittente "Dexsite <noreply@dexsite.it>" con un servizio SMTP (es. Resend) e i testi delle email di conferma e "password dimenticata" in italiano, con il nome Dexsite (oggi sono quelli di Supabase).
- **Google Maps**: aggiungere il nuovo dominio tra quelli consentiti della chiave.

## Alla tappa 11 (pagamenti veri)

- **Stripe**: nome dell'account e nome pubblico "Dexsite", logo, colori (grafite e menta), nome del prodotto "Dexsite" (oggi sono di prova).
- **Fatture in Cloud**: la riga è già "Dexsite · piano"; controllare nome e logo sul modello della fattura.
- **Privacy e condizioni**: le parti tra [ ] (titolare, indirizzo, email) col nome Dexsite e il dominio vero.
- **Deposito del marchio**: UIBM (Italia) o EUIPO (Europa), classi 9 (software) e 42 (servizi online), dopo averne parlato con un consulente.

## Alla tappa 9b (app negli store)

- **Identificativo dell'app**: oggi la prova Android è `it.cantiere.prova`. Quello definitivo (es. `it.dexsite.app`) non si cambia più dopo la pubblicazione: sceglierlo prima della prima build per gli store.
- **Nome nell'app**: `appName` "Dexsite" in `capacitor.config.ts` e `app_name` in `android/app/src/main/res/values/strings.xml` (oggi "Prova registratore").
- **Icone e schermata di avvio** native (Android e iPhone) dal marchio: piastrella grafite con la d; versione "adaptive" per Android con margine di sicurezza.
- **Schede degli store**: nome, sottotitolo con la frase, schermate, colori.

## Quando conviene (nessuna fretta)

- **Fatto il 2026-12-11**: chiavi del telefono `dexsite:nav` e `dexsite-theme` (la vecchia del tema si legge ancora). Il database IndexedDB `cantiere` della coda dei vocali **resta com'è di proposito**: rinominarlo vorrebbe dire copiare i vocali non ancora inviati, con il rischio di perderli, per un nome che nessuno vede.
- **Da fare tutto insieme, perché si rompe il login altrimenti** (nessuno strumento qui può farlo, va dal pannello): rinominare il progetto Vercel in `dexsite`, poi nello stesso momento Supabase › Authentication › URL (produzione e prova) col nuovo indirizzo, poi `capacitor.config.ts`, i 4 modelli in `supabase/templates/` (logo) da reincollare nel pannello, e i documenti. Rinominare il progetto Supabase `cantiere` in `dexsite` (Settings › General) si può fare subito, senza rischi: l'id non cambia.
- **Nomi interni**: cartella del progetto, repository GitHub, progetto Vercel e Supabase (`cantiere`), nome del pacchetto in `package.json`. Non li vede nessuno; rinominarli tocca deploy e collegamenti, quindi solo se servirà.
- **Immagine per la condivisione del link** (anteprima su WhatsApp quando si manda l'indirizzo del sito): oggi non c'è; da fare con la pagina di presentazione.
- **App già installate dalla schermata Home**: il nome e l'icona vecchi restano finché l'artigiano non la toglie e la rimette (iPhone non li aggiorna da solo). Da dire ai tester quando si invitano.
