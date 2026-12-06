import Link from "next/link";
import { Icon, type IconName } from "./icons";

export type Section = "home" | "clienti" | "listino" | "impostazioni";

const ITEMS: { key: Section; href: string; label: string; icon: IconName }[] = [
  { key: "home", href: "/app", label: "Home", icon: "home" },
  { key: "clienti", href: "/app/clienti", label: "Clienti", icon: "users" },
  { key: "listino", href: "/app/listino", label: "Listino", icon: "list" },
  { key: "impostazioni", href: "/app/impostazioni", label: "Impostazioni", icon: "settings" },
];

/**
 * Barra in basso delle pagine principali (ogni pagina dice in quale sezione si trova).
 * Nel sopralluogo e nel preventivo il suo posto va a "Registra vocale".
 */
export function BottomNav({ active }: { active: Section }) {
  return (
    <nav className="bottom-nav" aria-label="Sezioni">
      {ITEMS.map((it) => {
        const on = it.key === active;
        return (
          <Link key={it.key} href={it.href} className={on ? "nav-btn on" : "nav-btn"} aria-current={on ? "page" : undefined}>
            <Icon name={it.icon} size={22} />
            <span>{it.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
