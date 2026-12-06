import Link from "next/link";
import { Icon, type IconName } from "./icons";

export type Section = "home" | "attivita" | "clienti" | "listino";

const ITEMS: { key: Section; href: string; label: string; icon: IconName }[] = [
  { key: "home", href: "/app", label: "Home", icon: "home" },
  { key: "attivita", href: "/app/attivita", label: "Attività", icon: "check" },
  { key: "clienti", href: "/app/clienti", label: "Clienti", icon: "users" },
  { key: "listino", href: "/app/listino", label: "Listino", icon: "list" },
];

/**
 * Barra in basso delle pagine principali (ogni pagina dice in quale sezione si trova; Impostazioni si apre dall'ingranaggio della Home).
 * Nel sopralluogo e nel preventivo il suo posto va a "Registra vocale".
 */
export function BottomNav({ active }: { active: Section | null }) {
  return (
    <nav className="bottom-nav" aria-label="Sezioni">
      {ITEMS.map((it) => {
        const on = it.key === active;
        return (
          <Link key={it.key} href={it.href} className={on ? "nav-btn on" : "nav-btn"} aria-current={on ? "page" : undefined}>
            <span className="nav-ico">
              <Icon name={it.icon} size={22} />
            </span>
            <span>{it.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
