import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import { romeDay } from "@/modules/stato/due";
import { RecordFab } from "./record-fab";

export type Section = "home" | "attivita" | "clienti" | "listino";

/** Icone della barra: a tratto sottile, piene quando la voce e' attiva (le linee interne prendono il colore della barra). */
function NavIcon({ name, on }: { name: Section; on: boolean }) {
  const inner = on ? { stroke: "var(--tile)" } : undefined;
  const shapes: Record<Section, ReactNode> = {
    home: <path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-5.5H9v5.5H5.5A1.5 1.5 0 0 1 4 19z" />,
    attivita: (
      <>
        <rect x="4" y="4" width="16" height="16" rx="5" />
        <path d="M8.5 12.2l2.4 2.3 4.6-4.8" fill="none" style={inner} />
      </>
    ),
    clienti: (
      <>
        <circle cx="9" cy="8.5" r="3.5" />
        <path d="M2.8 19.5c.6-3.3 3.1-5.3 6.2-5.3s5.6 2 6.2 5.3z" />
        <path d="M16 5.2a3.4 3.4 0 0 1 0 6.6M18.2 14.4c1.7.7 2.8 2.4 3.1 4.8" fill="none" />
      </>
    ),
    listino: (
      <>
        <path d="M6.5 3.5h8.5l4 4v12a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5V5a1.5 1.5 0 0 1 1.5-1.5z" />
        <path d="M9 11h6M9 15h6" fill="none" style={inner} />
      </>
    ),
  };
  return (
    <svg
      className="ico"
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill={on ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={on ? 1.6 : 1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {shapes[name]}
    </svg>
  );
}

const ITEMS: { key: Section; href: string; label: string }[] = [
  { key: "home", href: "/app", label: "Home" },
  { key: "attivita", href: "/app/attivita", label: "Attività" },
  { key: "clienti", href: "/app/clienti", label: "Clienti" },
  { key: "listino", href: "/app/listino", label: "Listino" },
];

function NavLink({ it, on, badge }: { it: (typeof ITEMS)[number]; on: boolean; badge?: ReactNode }) {
  return (
    <Link href={it.href} className={on ? "nav-btn on" : "nav-btn"} aria-current={on ? "page" : undefined}>
      <span className="nav-ico">
        <NavIcon name={it.key} on={on} />
        {badge}
      </span>
      <span>{it.label}</span>
    </Link>
  );
}

/** Attivita' aperte scadute o per oggi (ora italiana): il numero rosso su "Attivita'". */
async function UrgentBadge() {
  const supabase = await createClient();
  const { count } = await supabase
    .from("inspection_items")
    .select("id", { count: "exact", head: true })
    .eq("zone", "tasks")
    .eq("done", false)
    .lte("due_date", romeDay(new Date()));
  if (!count) return null;
  return (
    <span className="nav-badge" aria-label={`${count} da fare entro oggi`}>
      {count > 9 ? "9+" : count}
    </span>
  );
}

/**
 * Barra in basso delle pagine principali: due voci per lato e, al centro, il microfono per un nuovo sopralluogo.
 * Impostazioni si apre dall'ingranaggio della Home; nel sopralluogo e nel preventivo il suo posto va a "Registra vocale".
 */
export function BottomNav({ active }: { active: Section | null }) {
  return (
    <nav className="bottom-nav" aria-label="Sezioni">
      <NavLink it={ITEMS[0]} on={active === ITEMS[0].key} />
      <NavLink
        it={ITEMS[1]}
        on={active === ITEMS[1].key}
        badge={
          <Suspense fallback={null}>
            <UrgentBadge />
          </Suspense>
        }
      />
      <span className="nav-fab-slot">
        <RecordFab />
      </span>
      <NavLink it={ITEMS[2]} on={active === ITEMS[2].key} />
      <NavLink it={ITEMS[3]} on={active === ITEMS[3].key} />
    </nav>
  );
}
