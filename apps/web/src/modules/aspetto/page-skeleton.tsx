/**
 * Sagoma della pagina mentre arrivano i dati: riquadri vuoti della stessa forma, al posto di "Caricamento…".
 * Compare solo dopo un attimo (CSS): se i dati arrivano subito non si vede nulla e il cambio di schermata resta pulito.
 */
export function PageSkeleton({ hero = false, rows = 4 }: { hero?: boolean; rows?: number }) {
  return (
    <div className="skeleton" role="status" aria-label="Caricamento">
      {hero && <div className="sk sk-hero" />}
      <div className="sk sk-list">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="sk-row">
            <span className="sk-dot" />
            <span className="sk-lines">
              <span className="sk-line" />
              <span className="sk-line short" />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
