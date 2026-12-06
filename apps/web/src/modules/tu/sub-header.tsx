import Link from "next/link";
import { Icon } from "@/modules/aspetto/icons";

/** Testata delle pagine dentro "Tu": indietro a "Tu" e titolo. */
export function SubHeader({ title }: { title: string }) {
  return (
    <header className="topbar">
      <Link href="/app/tu" className="cb" aria-label="Indietro: Tu">
        <Icon name="back" />
      </Link>
      <div className="ttl">{title}</div>
      <span className="cb-space" />
    </header>
  );
}
