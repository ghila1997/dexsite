import type { ReactNode } from "react";
import { BackButton } from "@/modules/aspetto/back-button";

/** Pagina di testo (privacy, condizioni, assistenza): leggibile anche senza account. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main className="legal-page">
      {/* Torna da dove si e' arrivati (Impostazioni o registrazione); aperta da sola, alla registrazione. */}
      <BackButton fallback="/registrati" />
      <h1>{title}</h1>
      <p className="muted">Ultimo aggiornamento: {updated}</p>
      {children}
    </main>
  );
}
