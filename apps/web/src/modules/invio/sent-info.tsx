import { Icon } from "@/modules/aspetto/icons";
import { PdfLink } from "./pdf-link";

const day = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", timeZone: "Europe/Rome" });

/** Quando e' partito, con quale numero, e se da allora il preventivo e' cambiato. */
export function SentInfo({ quoteId, number, sentAt, changed }: { quoteId: string; number: string | null; sentAt: string; changed: boolean }) {
  return (
    <div className="stack-xs">
      <p>
        <strong>Inviato il {day.format(new Date(sentAt))}</strong>
        {number && <span className="muted"> · n. {number}</span>}
      </p>
      {changed && <p className="warn-text">Modificato dopo l&apos;invio: il cliente ha la versione precedente.</p>}
      <PdfLink className="link-btn" href={`/api/quotes/${quoteId}/pdf?quale=inviato`}>
        <Icon name="eye" size={18} /> Vedi la versione inviata
      </PdfLink>
    </div>
  );
}
