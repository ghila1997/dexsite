# Regole e commissioni degli store (Apple e Google)

> Raccolto il 2026-12-09 da ricerche sul web (blog e pagine di aiuto), **non** dai testi ufficiali. Le cifre vanno ricontrollate alla tappa 9c prima di costruire il pagamento. Collegato alle decisioni "App negli store (Android e iPhone) con Capacitor" e "Pagamento negli store" (2026-12-10: acquisto nell'app con RevenueCat).

## Apple (App Store, vendita in Italia)

- L'Italia è tra i paesi UE in cui è consentito il link a un pagamento esterno. Le fonti riportano una commissione sul link esterno di circa 10-15% sulle vendite fatte entro 7 giorni dal clic, in vigore dal 1° ottobre 2026.
- L'acquisto dentro l'app costerebbe circa 15% per i piccoli sviluppatori, più alto per gli altri; le fonti discordano.
- Apple ha fatto appello contro la decisione UE: i termini possono ancora cambiare.
- Apple può rifiutare in revisione un'app che è "solo un sito impacchettato" (linea guida sulle funzioni minime): serve la registrazione nativa e conviene che l'app contenga i file.
- Account sviluppatore: 99 $/anno. Per compilare l'app iPhone serve un Mac o una compilazione in cloud.

## Google (Play Store)

- Dal 30 giugno 2026 (USA, SEE, Regno Unito) commissione di servizio separata da quella di fatturazione: servizio 10% sul primo milione di dollari all'anno, anche per gli abbonamenti rinnovabili; fatturazione 5%, che non si paga con link esterni o fatturazione alternativa. Alcune pagine mostrano ancora il sistema precedente e una tabella con 15-20% per programmi specifici: da verificare.
- Account: 25 $ una volta. Per gli account personali nuovi pare servire un test chiuso con alcuni tester per 14 giorni prima di pubblicare (da verificare).

## Fonti consultate

- https://appleinsider.com/articles/26/08/18/new-eu-app-store-terms-lower-both-costs-and-bar-to-entry-for-external-payments
- https://basic-tutorials.com/news/apple-app-store-eu-new-fees-and-rules-effective-october-1-2026/
- https://www.forasoft.com/blog/article/how-to-avoid-apple-pay-commission-204
- https://support.google.com/googleplay/android-developer/answer/17161464?hl=en
- https://android-developers.googleblog.com/2026/06/play-expanded-billing.html
