import Link from "next/link";
import { LegalPage } from "@/modules/auth/legal-page";

export const metadata = { title: "Condizioni d'uso · Dexsite" };

/* Testo da far verificare a un professionista prima del lancio. */
export default function TermsPage() {
  return (
    <LegalPage title="Condizioni d'uso" updated="10 dicembre 2026">
      <h2>Il servizio</h2>
      <p>
        Dexsite ti aiuta a registrare i sopralluoghi a voce e a preparare preventivi. Il servizio è fornito da Riccardo
        Ghilardotti.
      </p>
      <h2>Versione di prova</h2>
      <p>
        Dexsite è in prova gratuita: può contenere errori, cambiare o restare fermo per qualche tempo. Prima di chiedere un
        pagamento ti avvisiamo con largo anticipo, nell&apos;app e per email; senza una tua scelta non paghi nulla.
      </p>
      <h2>Il tuo account</h2>
      <p>Tieni riservata la password. Sei responsabile di quello che fai con il tuo account.</p>
      <h2>Quello che produce l&apos;app</h2>
      <p>
        Trascrizioni, righe e preventivi sono generati in automatico e possono contenere errori: controllali sempre prima
        di mandarli. Nulla viene inviato al cliente senza una tua conferma. Prezzi, quantità e contenuto dei preventivi
        che mandi sono una tua responsabilità: Dexsite non risponde di errori o mancanze in quello che invii ai tuoi
        clienti.
      </p>
      <h2>I tuoi dati</h2>
      <p>
        I dati che inserisci restano tuoi. Come li trattiamo è spiegato nell&apos;<Link href="/privacy">informativa privacy</Link>.
      </p>
      <h2>Modifiche e chiusura</h2>
      <p>
        Possiamo aggiornare queste condizioni: te lo diremo nell&apos;app. Puoi chiudere l&apos;account quando vuoi scrivendo a info@dexsite.it: come
        funziona è spiegato nell&apos;<Link href="/privacy">informativa privacy</Link>.
      </p>
      <h2>Contatti</h2>
      <p>info@dexsite.it</p>
    </LegalPage>
  );
}
