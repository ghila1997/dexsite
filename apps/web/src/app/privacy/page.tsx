import { LegalPage } from "@/modules/auth/legal-page";

export const metadata = { title: "Privacy · Dexsite" };

/* Testo da far verificare a un professionista prima del lancio. */
export default function PrivacyPage() {
  return (
    <LegalPage title="Informativa privacy" updated="10 dicembre 2026">
      <h2>Chi tratta i dati</h2>
      <p>
        Titolare del trattamento dei dati del tuo account è Riccardo Ghilardotti. Per qualsiasi richiesta scrivi a
        info@dexsite.it.
      </p>
      <h2>Quali dati</h2>
      <ul>
        <li>I dati del tuo account: nome e cognome, email, password (conservata cifrata), nome dell&apos;impresa, telefono.</li>
        <li>
          Quello che inserisci nell&apos;app per il tuo lavoro: clienti, indirizzi, vocali dei sopralluoghi, trascrizioni,
          foto, preventivi.
        </li>
        <li>La posizione del telefono, solo quando premi &quot;Usa la mia posizione&quot;.</li>
        <li>
          Quando segnali un problema o proponi un&apos;idea: il testo, lo screenshot se lo alleghi, le ultime schermate che
          hai aperto nell&apos;app e il tipo di telefono. Gli errori dell&apos;app si registrano da soli, con la schermata in
          cui sono successi, per poterli correggere.
        </li>
        <li>La tua risposta alla domanda &quot;Ti trovi bene con Dexsite?&quot;, se rispondi.</li>
      </ul>
      <h2>Perché</h2>
      <p>
        Solo per farti usare l&apos;app: accedere, trascrivere i vocali, preparare preventivi e documenti. Nessuna
        pubblicità e nessuna vendita dei dati.
      </p>
      <h2>I dati dei tuoi clienti</h2>
      <p>
        Dei dati dei tuoi clienti sei tu il titolare: Dexsite li conserva e li elabora per conto tuo, solo per le
        funzioni che usi.
      </p>
      <h2>Chi ci aiuta</h2>
      <ul>
        <li>Supabase: database, file e accesso (server nell&apos;Unione Europea).</li>
        <li>Vercel: il sito dell&apos;app.</li>
        <li>Deepgram: trascrizione dei vocali.</li>
        <li>OpenAI: divisione del parlato in righe e attività.</li>
        <li>Google Maps: suggerimenti degli indirizzi e posizione.</li>
        <li>Resend: invio a noi delle tue segnalazioni per mail.</li>
      </ul>
      <p>
        Alcuni di questi servizi hanno sede negli Stati Uniti: il trasferimento avviene con le garanzie previste dal
        GDPR (clausole contrattuali standard).
      </p>
      <h2>Dove stanno</h2>
      <p>
        Dati, vocali e foto sono salvati su Supabase, su server nell&apos;Unione Europea, e solo tu li vedi dal tuo account.
        I vocali passano a Deepgram e le trascrizioni a OpenAI solo per il tempo dell&apos;elaborazione.
      </p>
      <h2>Per quanto tempo</h2>
      <p>
        Finché hai l&apos;account. Per chiuderlo scrivi a info@dexsite.it dall&apos;email con cui sei registrato: entro 30
        giorni cancelliamo l&apos;account con tutti i dati, vocali e foto compresi, e te lo confermiamo per email.
      </p>
      <h2>I tuoi diritti</h2>
      <p>
        Puoi chiedere di vedere, correggere, esportare o cancellare i tuoi dati, e puoi rivolgerti al Garante per la
        protezione dei dati personali.
      </p>
    </LegalPage>
  );
}
