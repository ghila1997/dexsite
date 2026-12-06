import Link from "next/link";
import { LABOR_UNIT_LABEL, otherLaborUnit, type LaborUnit } from "@/modules/prezzi/pricing";
import { LaborUnitSwitch } from "./labor-unit-switch";
import type { QuoteWarnings } from "./types";

/** Cosa manca prima di mandare il preventivo. Non blocca nulla: avvisa e porta alla riga. */
type Props = { inspectionId: string; quoteId: string; laborUnit: LaborUnit; warnings: QuoteWarnings };

export function QuoteWarningsBox({ inspectionId, quoteId, laborUnit, warnings }: Props) {
  const href = (itemId: string) => `/app/sopralluoghi/${inspectionId}#item-${itemId}`;
  const any =
    warnings.empty ||
    warnings.unpriced.length > 0 ||
    warnings.missingQuantity.length > 0 ||
    warnings.otherUnitLabor.length > 0 ||
    warnings.blockingTasks.length > 0 ||
    warnings.internalPriced.length > 0 ||
    warnings.discountTooHigh;
  if (!any) return null;

  return (
    <div className="card warnings" role="status">
      <strong>Da controllare</strong>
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
        {warnings.otherUnitLabor.length > 0 && (
          <li>
            {warnings.otherUnitLabor.map((m, i) => (
              <span key={m.id}>
                {i > 0 && ", "}
                <Link href={href(m.id)}>{m.title}</Link>
              </span>
            ))}{" "}
            è a {LABOR_UNIT_LABEL[otherLaborUnit(laborUnit)]}, ma questo preventivo è a {LABOR_UNIT_LABEL[laborUnit]}. Passi a{" "}
            {LABOR_UNIT_LABEL[otherLaborUnit(laborUnit)]} solo per questo lavoro?
            <LaborUnitSwitch quoteId={quoteId} current={laborUnit} />
          </li>
        )}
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
    </div>
  );
}
