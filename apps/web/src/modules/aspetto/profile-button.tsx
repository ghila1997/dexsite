import Link from "next/link";
import { Icon } from "./icons";
import { ThemeToggle } from "./theme-toggle";

/** In alto a destra nelle pagine principali: tasto sole/luna per il tema e ingranaggio delle Impostazioni. */
export function ProfileLink() {
  return (
    <span className="head-actions">
      <ThemeToggle />
      <Link href="/app/tu" className="cb profile-btn" aria-label="Impostazioni">
        <Icon name="settings" />
      </Link>
    </span>
  );
}

/** Stesso gruppo, per Attivita', Clienti e Listino. */
export const ProfileButton = ProfileLink;
