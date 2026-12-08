import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/modules/aspetto/icons";

/** Pagina di testo (privacy, condizioni): leggibile anche senza account. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main className="legal-page">
      <Link className="cb" href="/registrati" aria-label="Indietro">
        <Icon name="back" />
      </Link>
      <h1>{title}</h1>
      <p className="muted">Ultimo aggiornamento: {updated}</p>
      {children}
    </main>
  );
}
