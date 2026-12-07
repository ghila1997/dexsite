import Link from "next/link";
import { LABOR_UNIT_PER } from "@/modules/prezzi/pricing";
import { Icon } from "@/modules/aspetto/icons";
import { countWarnings, sendBlockers } from "./summary";
import type { QuoteWarnings } from "./types";

/**
 * Cosa manca prima di mandare il preventivo, dentro il riquadro del totale. In rosso, sempre aperto, cio' che blocca
 * l'invio (costi d'acquisto); sotto gli avvisi che non bloccano.
 * Chiuso in una riga durante il sopralluogo, aperto a sopralluogo chiuso; ogni avviso porta alla riga.
 */
export function HeroWarnings({ inspectionId, warnings, startOpen }: { inspectionId: string; warnings: QuoteWarnings; startOpen: boolean }) {
  const href = (itemId: string) => `/app/sopralluoghi/${inspectionId}#item-${itemId}`;
  const count = countWarnings(warnings);
  const blockers = sendBlockers(warnings);
  if (count === 0 && blockers.length === 0) return null;

  return (
    <>
      {blockers.length > 0 && (
        <div className="hero-warnings hero-block" role="alert">
          <b>Prima di inviare</b>
          <ul className="warn-list">
            {blockers.map((b) => (
              <li key={b.id}>
                <Link href={href(b.id)}>{b.title}</Link>: {b.text}
              </li>
            ))}
          </ul>
        </div>
      )}
      {count > 0 && <Warnings inspectionId={inspectionId} warnings={warnings} startOpen={startOpen} count={count} />}
    </>
  );
}

function Warnings({ inspectionId, warnings, startOpen, count }: { inspectionId: string; warnings: QuoteWarnings; startOpen: boolean; count: number }) {
  const href = (itemId: string) => `/app/sopralluoghi/${inspectionId}#item-${itemId}`;
  return (
    <details className="hero-warnings" open={startOpen}>
      <summary>
        {count === 1 ? "1 punto da verificare" : `${count} punti da verificare`}
        <Icon name="chevron" size={14} />
      </summary>
      <ul className="warn-list">
        {warnings.empty && <li>Il preventivo è vuoto: aggiungi delle voci nel sopralluogo.</li>}
        {warnings.unpriced.length > 0 && (
          <li>
            {warnings.unpriced.length === 1 ? "1 voce senza prezzo" : `${warnings.unpriced.length} voci senza prezzo`}:{" "}
            {warnings.unpriced.map((u, i) => (
              <span key={u.id}>
                {i > 0 && ", "}
                <Link href={href(u.id)}>{u.title}</Link>
              </span>
            ))}
          </li>
        )}
        {warnings.missingRate.map((m) => (
          <li key={m.id}>
            Manca la tariffa a {LABOR_UNIT_PER[m.kind]} per <Link href={href(m.id)}>{m.title}</Link>: scrivila qui sotto in
            &quot;Prezzi di questo lavoro&quot;, o scrivi il prezzo sulla riga.
          </li>
        ))}
        {warnings.missingQuantity.map((m) => (
          <li key={m.id}>
            Mancano le ore (o giornate) di <Link href={href(m.id)}>{m.title}</Link>: per ora non compare nel preventivo.
          </li>
        ))}
        {warnings.blockingTasks.map((t) => (
          <li key={t.id}>
            Prezzo in sospeso per «{t.itemTitle}»: <Link href={href(t.id)}>{t.title}</Link>
          </li>
        ))}
        {warnings.internalPriced.length > 0 && (
          <li>
            Voci interne con prezzo, non conteggiate nel totale:{" "}
            {warnings.internalPriced.map((u, i) => (
              <span key={u.id}>
                {i > 0 && ", "}
                <Link href={href(u.id)}>{u.title}</Link>
              </span>
            ))}
          </li>
        )}
        {warnings.discountTooHigh && <li>Lo sconto supera il totale: è stato limitato al totale.</li>}
      </ul>
      <span className="small-note">Non bloccano l&apos;invio.</span>
    </details>
  );
}
