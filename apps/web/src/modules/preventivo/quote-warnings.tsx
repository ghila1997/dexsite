import Link from "next/link";
import { Icon } from "@/modules/aspetto/icons";
import { countWarnings, sendBlockers, warningRows } from "./summary";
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
  const href = (itemId: string) => (itemId === "manodopera" ? `/app/sopralluoghi/${inspectionId}` : `/app/sopralluoghi/${inspectionId}#item-${itemId}`);
  const { rows, general } = warningRows(warnings);
  return (
    <details className="hero-warnings" open={startOpen}>
      <summary>
        {count === 1 ? "1 punto da verificare" : `${count} punti da verificare`}
        <Icon name="chevron" size={14} />
      </summary>
      <ul className="warn-list">
        {general.map((g) => (
          <li key={g}>{g}</li>
        ))}
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={href(r.id)}>{r.title}</Link>: {r.texts.join(", ")}
          </li>
        ))}
      </ul>
      <span className="small-note">Non bloccano l&apos;invio.</span>
    </details>
  );
}
