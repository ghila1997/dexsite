import Link from "next/link";
import { LegalPage } from "@/modules/auth/legal-page";

export const metadata = { title: "Assistenza · Dexsite" };

/**
 * Pagina di assistenza pubblica: e' l'indirizzo "Supporto" della scheda negli store (Apple lo chiede).
 * L'email si legge da SUPPORT_EMAIL al momento della build (pagina statica); finche' manca resta il segnaposto.
 */
export default function SupportPage() {
  const email = process.env.SUPPORT_EMAIL?.trim() || null;
  return (
    <LegalPage title="Assistenza" updated="10 dicembre 2026">
      <h2>Dall&apos;app</h2>
      <p>
        Apri le <b>Impostazioni</b> (l&apos;ingranaggio in alto a destra) e scegli <b>Segnala un problema</b> o{" "}
        <b>Proponi un&apos;idea</b>. Puoi allegare uno screenshot. Ti rispondiamo per mail.
      </p>
      <p>
        Nell&apos;app per iPhone e Android, appena fai uno screenshot ti chiediamo se vuoi segnalare un problema: un tocco e lo
        screenshot è già allegato.
      </p>
      <h2>Per mail</h2>
      <p>
        Se non riesci a entrare nell&apos;app, scrivi a{" "}
        {email ? <a href={`mailto:${email}`}>{email}</a> : "[EMAIL DI CONTATTO]"}. Indica l&apos;email con cui ti sei
        registrato e cosa stavi facendo.
      </p>
      <h2>Abbonamento e dati</h2>
      <p>
        Abbonamento, dati di fatturazione e ricevute sono in Impostazioni › Abbonamento. Per i tuoi dati personali leggi
        l&apos;<Link href="/privacy">informativa privacy</Link>.
      </p>
    </LegalPage>
  );
}
