import { BrandMark } from "./brand";

/**
 * Schermata vuota alla prima volta (nessun sopralluogo, cliente, voce di listino, attivita'): il marchio piccolo e
 * tenue, una frase e cosa fare. Per "nessun risultato" di una ricerca o di un filtro resta la riga semplice.
 */
export function EmptyState({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="empty-state">
      <BrandMark size={44} className="empty-mark" decorative />
      <p className="empty-title">{title}</p>
      <p className="muted">{sub}</p>
    </div>
  );
}
