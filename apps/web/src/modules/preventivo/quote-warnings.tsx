import Link from "next/link";
import { LABOR_UNIT_PER } from "@/modules/prezzi/pricing";
import { quantityLabel } from "@/modules/listino/units";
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
        {warnings.empty && <li>Preventivo vuoto: aggiungi delle righe.</li>}
        {warnings.unpriced.length > 0 && (
          <li>
            {warnings.unpriced.length === 1 ? "1 riga senza prezzo" : `${warnings.unpriced.length} righe senza prezzo`}:{" "}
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
            Tariffa a {LABOR_UNIT_PER[m.kind]} non impostata per <Link href={href(m.id)}>{m.title}</Link>: indicala in Impostazioni › Tariffe e ricarichi
            o inserisci il prezzo nella riga.
          </li>
        ))}
        {warnings.missingQuantity.map((m) => (
          <li key={m.id}>
            Quantità mancante per <Link href={href(m.id)}>{m.title}</Link>: la riga non compare nel preventivo.
          </li>
        ))}
        {warnings.blockingTasks.map((t) => (
          <li key={t.id}>
            Prezzo in sospeso per «{t.itemTitle}»: <Link href={href(t.id)}>{t.title}</Link>
          </li>
        ))}
        {warnings.internalPriced.length > 0 && (
          <li>
            Righe interne con prezzo, escluse dal totale:{" "}
            {warnings.internalPriced.map((u, i) => (
              <span key={u.id}>
                {i > 0 && ", "}
                <Link href={href(u.id)}>{u.title}</Link>
              </span>
            ))}
          </li>
        )}
        {warnings.discountTooHigh && <li>Sconto superiore al totale: ridotto al totale.</li>}
        {warnings.noLabor && (
          <li>
            Il preventivo non ha manodopera: nessuna voce ha un tempo di lavoro. Scrivilo sulle voci o il totale nella riga Manodopera.
          </li>
        )}
        {warnings.laborMissing && warnings.laborMissing.length > 0 && (
          <li>
            Manodopera da verificare: {warnings.laborMissing.length === 1 ? "1 voce non ha" : `${warnings.laborMissing.length} voci non hanno`} un tempo
            di lavoro (
            {warnings.laborMissing.map((u, i) => (
              <span key={u.id}>
                {i > 0 && ", "}
                <Link href={href(u.id)}>{u.title}</Link>
              </span>
            ))}
            ). Se è compreso negli altri lavori scrivi il totale nella riga Manodopera, altrimenti aggiungi il tempo.
          </li>
        )}
        {warnings.laborAdded && (
          <li>
            Un vocale ha aggiunto{" "}
            {[
              warnings.laborAdded.days > 0 ? quantityLabel(warnings.laborAdded.days, "giornate") : null,
              warnings.laborAdded.hours > 0 ? quantityLabel(warnings.laborAdded.hours, "ore") : null,
            ]
              .filter(Boolean)
              .join(" e ")}{" "}
            di lavoro dopo il totale che hai scritto: controlla la riga Manodopera.
          </li>
        )}
        {warnings.includedNoTime?.map((m) => (
          <li key={m.id}>
            <Link href={href(m.id)}>{m.title}</Link>: «Fornitura e posa» senza tempo, la posa non è nel prezzo.
          </li>
        ))}
      </ul>
      <span className="small-note">Non bloccano l&apos;invio.</span>
    </details>
  );
}
