"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { QuoteOptions, type QuoteOptionsProps } from "@/modules/preventivo/quote-options";
import type { SendBlocker } from "@/modules/preventivo/summary";

type Props = {
  quoteId: string;
  /** Quante cose "Da controllare": non bloccano l'invio, si ricordano. */
  warnings: number;
  missingBusiness: boolean;
  /** Come vede i prezzi, compreso e condizioni: si guardano qui, prima di condividere. */
  options?: Omit<QuoteOptionsProps, "onSaved">;
};

type Ready = { file: File; url: string; canShare: boolean };

/**
 * Invio dal menu "Condividi" del telefono. Il PDF si prepara appena si apre il pannello:
 * su iPhone la condivisione di un file funziona solo subito dopo un tocco, quindi al tocco
 * di "Condividi" il file deve essere gia' pronto.
 */
type TriggerProps = Props & {
  /** "slot": a destra nella barra in basso del sopralluogo, icona con la scritta sotto. */
  variant: "slot";
  label?: string;
  /** Se c'e', il pulsante e' spento e dice perche'. */
  disabledReason?: string;
  /** Righe che impediscono l'invio (costo d'acquisto mancante o prezzo sotto il costo): il pannello le elenca e basta. */
  blockers?: SendBlocker[];
  /** Per i link alle righe bloccanti. */
  inspectionId?: string;
};

export function SendQuote({ quoteId, warnings, missingBusiness, options, variant, label = "Invia al cliente", disabledReason, blockers = [], inspectionId }: TriggerProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {variant === "slot" && (
        <button type="button" className="dock-slot acc" aria-label={label} title={disabledReason} disabled={!!disabledReason} onClick={() => setOpen(true)}>
          <Icon name="share" />
          Invia
        </button>
      )}
      {open &&
        (blockers.length > 0 ? (
          <BlockedSheet blockers={blockers} inspectionId={inspectionId} onClose={() => setOpen(false)} />
        ) : (
          <SendSheet quoteId={quoteId} warnings={warnings} missingBusiness={missingBusiness} options={options} onClose={() => setOpen(false)} />
        ))}
    </>
  );
}

/** Prima di inviare mancano dei costi: si dice quali, con il link alla riga. Il PDF non si prepara (niente numero). */
function BlockedSheet({ blockers, inspectionId, onClose }: { blockers: SendBlocker[]; inspectionId?: string; onClose: () => void }) {
  return (
    <Sheet title="Invia al cliente" onClose={onClose}>
      <div className="stack send-sheet">
        <h2>Prima di inviare</h2>
        <p>Indica i costi mancanti: sono la soglia minima del prezzo.</p>
        <ul className="warn-list">
          {blockers.map((b) => (
            <li key={b.id}>
              {inspectionId ? (
                <Link href={`/app/sopralluoghi/${inspectionId}#item-${b.id}`} onClick={onClose}>
                  {b.title}
                </Link>
              ) : (
                b.title
              )}
              : {b.text}
            </li>
          ))}
        </ul>
        <button type="button" className="btn ghost" onClick={onClose}>
          Ho capito
        </button>
      </div>
    </Sheet>
  );
}

function SendSheet({ quoteId, warnings, missingBusiness, options, onClose }: Props & { onClose: () => void }) {
  const router = useRouter();
  const [ready, setReady] = useState<Ready | null>(null);
  const [failed, setFailed] = useState(false);
  // Prova o abbonamento scaduto: il server non prepara il PDF da inviare.
  const [needsSub, setNeedsSub] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const urlRef = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const res = await fetch(`/api/quotes/${quoteId}/pdf`, { method: "POST" });
        if (res.status === 402) {
          if (alive) setNeedsSub(true);
          return;
        }
        if (!res.ok) throw new Error(String(res.status));
        const blob = await res.blob();
        const name = decodeURIComponent(res.headers.get("X-File-Name") ?? "") || "Preventivo.pdf";
        const file = new File([blob], name, { type: "application/pdf" });
        const url = URL.createObjectURL(file);
        if (!alive) return URL.revokeObjectURL(url);
        urlRef.current = url;
        const canShare = typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
        setReady({ file, url, canShare });
        // Il numero appena assegnato si vede anche nella pagina.
        router.refresh();
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    };
  }, [quoteId, attempt, router]);

  async function markSent() {
    setBusy(true);
    const res = await fetch(`/api/quotes/${quoteId}/sent`, { method: "POST" }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setMsg("Preventivo inviato, ma impossibile aggiornarne lo stato. Impostalo a «Inviato» dallo stato del preventivo.");
    router.refresh();
    onClose();
  }

  async function share() {
    if (!ready) return;
    setMsg(null);
    try {
      // Solo il file: con un testo in piu' alcune app (o "Salva su File") ricevono due allegati.
      await navigator.share({ files: [ready.file] });
    } catch (e) {
      // Chiuso il menu senza scegliere: non e' partito niente.
      if (e instanceof DOMException && e.name === "AbortError") return;
      return setMsg("Impossibile aprire la condivisione. Riprova.");
    }
    await markSent();
  }

  return (
    <Sheet title="Invia al cliente" onClose={onClose}>
      <div className="stack send-sheet">
        <h2>Invia al cliente</h2>

        {warnings > 0 && (
          <p className="warn-text">
            {warnings === 1 ? "1 punto da verificare" : `${warnings} punti da verificare`} nel preventivo. L&apos;invio è comunque possibile.
          </p>
        )}
        {missingBusiness && (
          <p className="warn-text">
            Nel PDF manca la ragione sociale. <Link href="/app/tu/impresa">Aggiungila</Link>
          </p>
        )}

        {options && (
          <QuoteOptions
            {...options}
            onSaved={() => {
              // Cambiato qualcosa che finisce nel PDF: si rifa'.
              setReady(null);
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          />
        )}

        {needsSub && (
          <>
            <p role="alert" className="error">
              Abbonamento non attivo: per inviare il preventivo abbonati. Puoi sempre guardarlo con Anteprima.
            </p>
            <a className="btn" href="/app/tu/abbonamento">
              Abbonati
            </a>
          </>
        )}
        {!ready && !failed && !needsSub && (
          <p className="muted" role="status">
            Generazione del PDF…
          </p>
        )}
        {failed && (
          <>
            <p role="alert" className="error">
              Impossibile preparare il PDF.
            </p>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setFailed(false);
                setAttempt((n) => n + 1);
              }}
            >
              Riprova
            </button>
          </>
        )}

        {ready && (
          <>
            <p className="send-file">
              <Icon name="doc" size={18} /> {ready.file.name}
            </p>
            <a className="btn ghost" href={ready.url} target="_blank" rel="noopener">
              <Icon name="eye" size={20} /> Vedi PDF
            </a>
            {ready.canShare ? (
              <button type="button" className="btn" onClick={() => void share()} disabled={busy}>
                <Icon name="share" size={20} /> {busy ? "Attendere…" : "Condividi"}
              </button>
            ) : (
              <>
                <a className="btn" href={ready.url} download={ready.file.name} onClick={() => setDownloaded(true)}>
                  <Icon name="down" size={20} /> Scarica PDF
                </a>
                {downloaded && (
                  <button type="button" className="btn ghost" onClick={() => void markSent()} disabled={busy}>
                    <Icon name="check" size={20} /> Segna come inviato
                  </button>
                )}
              </>
            )}
            <p className="small-note">Scegli come inviarlo (WhatsApp, email…). Dopo l&apos;invio il preventivo risulta «Inviato».</p>
          </>
        )}

        {msg && (
          <p role="alert" className="error">
            {msg}
          </p>
        )}
      </div>
    </Sheet>
  );
}
