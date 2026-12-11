# Prova di fattibilità dell'app negli store: risultati

> Tappa 9a. Android provato l'11 dicembre 2026 su Samsung S25 (Android 17, One UI 9.0, WebView 158). iPhone da fare (iPhone 17 Pro Max). I numeri vengono dalla pagina di prova in `apps/mobile/www/index.html`, che misura i secondi silenziosi dell'audio registrato (livello molto basso), parlando e contando ad alta voce per tutto il tempo.

## Microfono in background (Android)

| Registratore | Schermo acceso | Schermo bloccato | Altra app |
|---|---|---|---|
| Browser (come la PWA), senza servizio | 0 silenziosi su 20 | 19 su 24 | 22 su 25 |
| Nativo, senza servizio | 0 su 21 | 13 su 21 | 16 su 23 |
| Browser, con servizio in primo piano | - | 3 su 22 | 2 su 21 |
| **Nativo, con servizio in primo piano** | - | **0 su 22** | **0 su 20** |

Il servizio in primo piano è di tipo `microphone` (permessi `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MICROPHONE`, `WAKE_LOCK`; senza `WAKE_LOCK` il servizio non parte). Plugin usato: `@capawesome-team/capacitor-android-foreground-service`, `serviceType` 128. Non annotato dall'utente se la notifica "Registrazione in corso" era visibile.

## Cosa è stato provato nell'app che apre il sito

Accesso, sopralluoghi, 3 vocali di fila, modalità aereo con app aperta, apertura a freddo senza rete, gesti (trascinare righe, scorrere per eliminare, pannello dal basso), tastiera: tutto bene secondo l'utente. Unico difetto, sistemato nel sito: contenuto sotto orologio, fotocamera e pulsanti di sistema (vedi DECISIONS).

## Per le prove dal telefono sul PC di sviluppo

L'app può aprire il sito dal PC (`CAP_MODE=site CAP_URL=http://<indirizzo> npx cap sync android`). Servono: permesso `ACCESS_LOCAL_NETWORK` (Android 17 blocca la rete locale), `allowedDevOrigins` in `next.config.ts` (solo in locale, mai nel repo) e di concedere il permesso con `adb shell pm grant`. Il permesso di rete locale va tolto dalla versione vera (9b).

## iPhone

Il progetto iPhone non è stato generato: `cap add ios` su Windows fallisce (collegamenti simbolici) e il plugin del registratore non ha pacchetto per il sistema di pacchetti di default; va generato in cloud con CocoaPods. Servono account Apple Developer e compilazione in cloud (tappa 9t).
