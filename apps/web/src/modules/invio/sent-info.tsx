import { Icon } from "@/modules/aspetto/icons";

const day = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", timeZone: "Europe/Rome" });

/** Quando e' partito, con quale numero, e se da allora il preventivo e' cambiato. */
export function SentInfo({ quoteId, number, sentAt, changed }: { quoteId: string; number: string | null; sentAt: string; changed: boolean }) {
  return (
    <div className="stack-xs">
      <p>
        <strong>Inviato il {day.format(new Date(sentAt))}</strong>
        {number && <span className="muted"> · n. {number}</span>}
      </p>
      {changed && <p className="warn-text">Modificato dopo l&apos;invio: il cliente ha ancora la versione di prima. Invialo di nuovo se vuoi che veda le modifiche.</p>}
      <a className="link-btn" href={`/api/quotes/${quoteId}/pdf?quale=inviato`} target="_blank" rel="noopener">
        <Icon name="eye" size={18} /> Vedi quello inviato
      </a>
    </div>
  );
}
