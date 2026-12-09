import Link from "next/link";
import { Icon } from "./icons";

/** Ingranaggio tondo in alto a destra: porta alle Impostazioni da ogni pagina principale. */
export function ProfileLink() {
  return (
    <Link href="/app/tu" className="cb profile-btn" aria-label="Impostazioni">
      <Icon name="settings" />
    </Link>
  );
}

/** Stesso tasto, per Attivita', Clienti e Listino. */
export const ProfileButton = ProfileLink;
