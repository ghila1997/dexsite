# Da fare: le parole scritte mentre parli

Stato: **da fare più avanti** (utente, 2026-12-11); design da fare. Nasce dalla pagina di presentazione, dove la scena del telefono mostra già il testo parola per parola durante la registrazione (solo lì: `apps/web/src/modules/sito/demo-app.tsx`).

## Cosa vorrebbe l'artigiano

Mentre registra un vocale, sotto il timer compaiono le parole che sta dicendo, una alla volta. Vede subito che l'app lo sta sentendo bene, e se una parola viene capita male (un nome, una misura) se ne accorge mentre parla.

## Com'è oggi

La schermata di registrazione mostra solo il timer. Il vocale si salva sul telefono, si invia, e la trascrizione (Deepgram) arriva dopo, in un job asincrono, insieme alla divisione in righe ([docs/sopralluogo](../docs/sopralluogo/README.md), regola "Trascrizione e LLM in job asincroni" nel CLAUDE.md).

## Cosa serve (da progettare)

- Trascrizione in streaming: Deepgram ha un collegamento dal vivo (WebSocket) che restituisce le parole mentre arrivano. Serve una chiave temporanea data dal server, mai la chiave vera sul telefono.
- Il testo dal vivo è **solo da guardare**: le righe continuano a nascere dalla trascrizione completa a vocale chiuso, come oggi. Così non cambia niente se il collegamento cade a metà.
- Senza rete: la registrazione deve continuare come adesso (vocale salvato e inviato dopo); il testo dal vivo semplicemente non compare, con una scritta tipo "Il testo arriva quando torna la rete".
- Da verificare su iPhone (Safari e app negli store): microfono e collegamento insieme, schermo bloccato, cambio di app.

## Da decidere

- Costo: il vocale verrebbe trascritto due volte (dal vivo e poi completo), a meno di usare il testo dal vivo anche per le righe. Da confrontare con i prezzi Deepgram del momento.
- Se tenere anche la trascrizione completa dopo, o fidarsi di quella dal vivo quando è arrivata intera.
