# Da fare: l'app web pensata per il computer

Stato: **deciso che si fa** (utente, 2026-12-11); design e posto nella roadmap ancora da fare, con la skill `saas-architect` quando si mette in calendario.

## Perché

Dalla pagina di presentazione (dexsite.it), chi è al computer e tocca "Prova gratis" va alla registrazione nel browser (dal telefono va invece allo store: [docs/sito](../docs/sito/README.md) quando ci sarà, codice in `apps/web/src/modules/sito/platform.ts`). Quindi chi apre Dexsite dal computer deve potersi registrare e lavorare bene anche lì, non trovarsi l'app del telefono stretta in mezzo allo schermo.

## Com'è oggi

L'app è pensata per il telefono: una colonna larga al massimo 36rem (`.page` in `globals.css`), centrata. Sul computer funziona, ma è una striscia stretta con tanto vuoto ai lati, barra in basso e pulsanti fatti per il pollice.

## Cosa serve (da progettare)

- Spaziature, larghezze e tipografia definite per schermi larghi, non la colonna del telefono allargata.
- Registrazione e accesso comodi dal computer (pagine Accedi e Registrati a misura di schermo largo).
- Scheda del sopralluogo su due colonne (righe da una parte, riepilogo e preventivo dall'altra), Home e Clienti come elenchi larghi.
- Barra in basso e pulsanti "da pollice" ripensati per mouse e tastiera (menu laterale o in alto).
- Il vocale dal computer: microfono del computer o "registra dal telefono"; da decidere.
- Stesso account e stessi dati del telefono; nessuna funzione solo da computer, per ora.

## Installarla sul computer

L'app è già una PWA (`apps/web/src/app/manifest.ts`, finestra a sé): oggi si installa da Chrome ed Edge (icona "Installa" nella barra dell'indirizzo, Windows e Mac) e da Safari su Mac (File › Aggiungi al Dock, da macOS Sonoma); Firefox su computer no. Stesso codice e stesso account del telefono: niente programma separato da mantenere.

- Va proposta **dall'app**, non dal sito: il browser lascia chiedere l'installazione solo alla pagina dell'app stessa (`app.dexsite.it`), e il sito è su un altro indirizzo (`dexsite.it`). Posti probabili: dopo la registrazione dal computer, e in Impostazioni ("Installa Dexsite sul computer"), con le istruzioni per Safari dove il pulsante automatico non c'è.
- Ha senso proporla solo dopo il layout per schermi larghi: installata oggi sarebbe una finestra con la colonna del telefono.

## Da decidere

- Quando farla: prima del lancio pubblico (tappa 12) è probabile che serva, perché la pagina di presentazione manda lì chi è al computer.
- Fin dove arrivare: solo un layout curato, o anche cose che al computer si fanno meglio (scrivere il listino, guardare le statistiche).
