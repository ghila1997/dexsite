# Rebrand Dexsite: cosa resta da cambiare

> Da fare, non ancora fatto. Il nome e il marchio sono decisi ("Nome Dexsite e marchio" in [DECISIONS.md](../DECISIONS.md)); nell'app sono già cambiati il 2026-12-10 (titoli delle pagine, Accedi, icone, favicon, manifest, testi, PDF, riga della fattura). Qui il resto, con il momento giusto per farlo, perché nulla resti col vecchio nome.

## Appena compri il dominio

- **dexsite.it comprato** (Aruba, DNS su Aruba). dexsite.app ancora da valutare. Il .com è preso.
- **Dominio sull'app: fatto il 2026-12-11** (decisione "L'app su app.dexsite.it" in DECISIONS.md): Vercel, DNS Aruba, Supabase URL e modelli email, progetti rinominati `dexsite`. Resta: `capacitor.config.ts` va salvato su git insieme a `apps/mobile` (tappa 9b); togliere `cantiere-*` dagli indirizzi di ritorno di `dexsite-prova` e cambiarne la Site URL in `dexsite-git-ambiente-di-prova-…` quando quel branch avrà un'anteprima col nome nuovo.
- **Email**: fatto. Mittente `Dexsite <noreply@mail.dexsite.it>` via Resend, modelli in italiano col marchio (vedi [docs/auth](../docs/auth/README.md)).
- **Google Maps**: niente da fare, la chiave si usa solo dal server.

## Alla tappa 11 (pagamenti veri)

- **Stripe**: nome dell'account e nome pubblico "Dexsite", logo, colori (grafite e menta), nome del prodotto "Dexsite" (oggi sono di prova).
- **Fatture in Cloud**: la riga è già "Dexsite · piano"; controllare nome e logo sul modello della fattura.
- **Privacy e condizioni**: le parti tra [ ] (titolare, indirizzo, email) col nome Dexsite e il dominio vero.
- **Deposito del marchio**: UIBM (Italia) o EUIPO (Europa), classi 9 (software) e 42 (servizi online), dopo averne parlato con un consulente.

## Alla tappa 9b (app negli store)

- **Identificativo dell'app: fatto il 2026-12-11**, `it.dexsite.app` (prima `it.cantiere.prova`), nella cartella `apps/mobile` non ancora salvata su git. Il telefono la vede come un'app nuova: la prova vecchia va disinstallata a mano.
- **Nome nell'app**: `appName` "Dexsite" in `capacitor.config.ts` e `app_name` in `android/app/src/main/res/values/strings.xml` (oggi "Prova registratore").
- **Icone e schermata di avvio** native (Android e iPhone) dal marchio: piastrella grafite con la d; versione "adaptive" per Android con margine di sicurezza.
- **Schede degli store**: nome, sottotitolo con la frase, schermate, colori.

## Quando conviene (nessuna fretta)

- **Fatto il 2026-12-11**: chiavi del telefono `dexsite:nav` e `dexsite-theme` (la vecchia del tema si legge ancora). La coda dei vocali e delle foto è passata al database `dexsite`; quello vecchio `cantiere` si legge ancora finché si svuota, senza copiare nulla (`withLegacy`). Quando nessuno avrà più vocali in coda col nome vecchio si potrà togliere la lettura.
- **Da fare tutto insieme, perché si rompe il login altrimenti** (nessuno strumento qui può farlo, va dal pannello): rinominare il progetto Vercel in `dexsite`, poi nello stesso momento Supabase › Authentication › URL (produzione e prova) col nuovo indirizzo, poi `capacitor.config.ts`, i 4 modelli in `supabase/templates/` (logo) da reincollare nel pannello, e i documenti. Rinominare il progetto Supabase `cantiere` in `dexsite` (Settings › General) si può fare subito, senza rischi: l'id non cambia.
- **Nomi interni**: cartella del progetto e repository GitHub (`sopralluogo`, da rinominare `dexsite` dalle impostazioni di GitHub; Vercel resta collegato). Non li vede nessuno; rinominarli tocca deploy e collegamenti, quindi solo se servirà.
- **Immagine per la condivisione del link** (anteprima su WhatsApp quando si manda l'indirizzo del sito): oggi non c'è; da fare con la pagina di presentazione.
- **App già installate dalla schermata Home**: il nome e l'icona vecchi restano finché l'artigiano non la toglie e la rimette (iPhone non li aggiorna da solo). Da dire ai tester quando si invitano.
