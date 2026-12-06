import { STATUS_LABEL, type QuoteStatus } from "./status";

/** Lo stato del preventivo come etichetta: i colori sono variabili del tema, mai scritti qui. */
export function StatusPill({ status }: { status: QuoteStatus }) {
  return <span className={`pill pill-${status}`}>{STATUS_LABEL[status]}</span>;
}
