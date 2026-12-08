import Link from "next/link";
import { LegalPage } from "@/modules/auth/legal-page";

export const metadata = { title: "Condizioni d'uso · Cantiere" };

/* Testo da far verificare a un professionista prima del lancio: le parti tra [ ] vanno completate. */
export default function TermsPage() {
  return (
    <LegalPage title="Condizioni d'uso" updated="8 dicembre 2026">
      <h2>Il servizio</h2>
      <p>
        Cantiere ti aiuta a registrare i sopralluoghi a voce e a preparare preventivi. Il servizio è fornito da [NOME E
        DATI DEL FORNITORE].
      </p>
      <h2>Il tuo account</h2>
      <p>Tieni riservata la password. Sei responsabile di quello che fai con il tuo account.</p>
      <h2>Quello che produce l&apos;app</h2>
      <p>
        Trascrizioni, righe e preventivi sono generati in automatico e possono contenere errori: controllali sempre prima
        di mandarli. Nulla viene inviato al cliente senza una tua conferma.
      </p>
      <h2>I tuoi dati</h2>
      <p>
        I dati che inserisci restano tuoi. Come li trattiamo è spiegato nell&apos;<Link href="/privacy">informativa privacy</Link>.
      </p>
      <h2>Modifiche e chiusura</h2>
      <p>
        Possiamo aggiornare queste condizioni: te lo diremo nell&apos;app. Puoi chiedere di chiudere l&apos;account quando vuoi.
      </p>
      <h2>Contatti</h2>
      <p>[EMAIL DI CONTATTO]</p>
    </LegalPage>
  );
}
