"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { nativeFiles } from "@/lib/native-files";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { QuoteOptions, type QuoteOptionsProps } from "@/modules/preventivo/quote-options";
import type { SendBlocker } from "@/modules/preventivo/summary";
import { cleanTitle, TITLE_MAX } from "@/modules/stato/title";

type Props = {
  quoteId: string;
  /** Quante cose "Da controllare": non bloccano l'invio, si ricordano. */
  warnings: number;
  /** Dati essenziali dell'impresa che mancano nel PDF ("l'indirizzo", "la partita IVA"…). */
  missingBusiness: string[];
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
  /** Tasto acceso dalla guida al primo accesso (`data-guide`): solo quello della scheda del sopralluogo. */
  guide?: boolean;
  /** Se c'e', il pulsante e' spento e dice perche'. */
  disabledReason?: string;
  /** Righe che impediscono l'invio (costo d'acquisto mancante o prezzo sotto il costo): il pannello le elenca e basta. */
  blockers?: SendBlocker[];
  /** Per i link alle righe bloccanti. */
  inspectionId?: string;
};

export function SendQuote({ quoteId, warnings, missingBusiness, options, variant, label = "Invia al cliente", guide = false, disabledReason, blockers = [], inspectionId }: TriggerProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {variant === "slot" && (
        <button type="button" className="dock-slot acc" aria-label={label} title={disabledReason} disabled={!!disabledReason} onClick={() => setOpen(true)} data-guide={guide ? "send" : undefined}>
          <Icon name="share" />
          Invia
        </button>
      )}
      {open &&
        (blockers.length > 0 ? (
          <BlockedSheet blockers={blockers} inspectionId={inspectionId} onClose={() => setOpen(false)} />
        ) : (
          <SendSheet
            quoteId={quoteId}
            inspectionId={inspectionId}
            warnings={warnings}
            missingBusiness={missingBusiness}
            options={options}
            onClose={() => setOpen(false)}
          />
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

function SendSheet({ quoteId, inspectionId, warnings, missingBusiness, options, onClose }: Props & { inspectionId?: string; onClose: () => void }) {
  const refreshData = useRefreshData();
  const [ready, setReady] = useState<Ready | null>(null);
  // L'oggetto scritto nel PDF ("" se il lavoro non ha ancora un titolo); resta visibile mentre il PDF si rifa'.
  const [subject, setSubject] = useState<string | null>(null);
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
        const subject = decodeURIComponent(res.headers.get("X-Subject") ?? "");
        const file = new File([blob], name, { type: "application/pdf" });
        const url = URL.createObjectURL(file);
        if (!alive) return URL.revokeObjectURL(url);
        urlRef.current = url;
        const canShare = !!nativeFiles() || (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] }));
        setReady({ file, url, canShare });
        setSubject(subject);
        // Il numero appena assegnato si vede anche nella pagina.
        refreshData();
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    };
  }, [quoteId, attempt, refreshData]);

  async function markSent() {
    setBusy(true);
    const res = await fetch(`/api/quotes/${quoteId}/sent`, { method: "POST" }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setMsg("Preventivo inviato, ma impossibile aggiornarne lo stato. Impostalo a «Inviato» dallo stato del preventivo.");
    refreshData();
    onClose();
  }

  async function share() {
    if (!ready) return;
    setMsg(null);
    try {
      // Nell'app degli store: condivisione del telefono (il browser dentro l'app Android non sa condividere file).
      const files = nativeFiles();
      if (files) {
        if ((await files.share(ready.file)) === "cancelled") return;
      } else {
        // Solo il file: con un testo in piu' alcune app (o "Salva su File") ricevono due allegati.
        await navigator.share({ files: [ready.file] });
      }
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
        {missingBusiness.length > 0 && (
          <p className="warn-text">
            Nel PDF {missingBusiness.length === 1 ? "manca" : "mancano"} {listText(missingBusiness)} dell&apos;impresa.{" "}
            <Link href="/app/tu/impresa">Completa i dati</Link>
          </p>
        )}

        {subject !== null && inspectionId && (
          <SubjectRow
            inspectionId={inspectionId}
            subject={subject}
            onSaved={() => {
              // L'oggetto e' scritto nel PDF: si rifa'.
              refreshData();
              setReady(null);
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          />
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
            <a
              className="btn ghost"
              href={ready.url}
              target="_blank"
              rel="noopener"
              onClick={(e) => {
                // Nell'app degli store il PDF si apre con l'app del telefono.
                const files = nativeFiles();
                if (!files) return;
                e.preventDefault();
                files.open(ready.file).catch(() => setMsg("Impossibile aprire il PDF. Riprova."));
              }}
            >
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

/**
 * L'oggetto del preventivo (il titolo del lavoro, proposto dall'AI): si guarda e si corregge prima di inviare.
 * Scritto qui vale anche in cima alla scheda e negli elenchi, e l'AI non lo cambia piu'.
 */
function SubjectRow({ inspectionId, subject, onSaved }: { inspectionId: string; subject: string; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next = cleanTitle(String(new FormData(e.currentTarget).get("subject") ?? ""));
    if (!next) return setError("Scrivi l'oggetto, ad esempio «Rifacimento bagno».");
    if (next === subject) return setEditing(false);
    setError(null);
    setBusy(true);
    const { data, error: err } = await createClient().rpc("set_inspection_title", { p_id: inspectionId, p_title: next, p_source: "user" });
    setBusy(false);
    if (err || data !== true) return setError("Impossibile salvare. Riprova.");
    setEditing(false);
    onSaved();
  }

  return (
    <div className="quote-options">
      <ul className="settings-rows">
        <li>
          <button type="button" className="settings-row" onClick={() => setEditing(true)}>
            <span className="settings-t">
              <b>Oggetto</b>
              <span className="muted">{subject || "Da scrivere"}</span>
            </span>
            <Icon name="next" size={18} />
          </button>
        </li>
      </ul>
      {editing && (
        <Sheet title="Oggetto" onClose={() => setEditing(false)}>
          <form className="form" onSubmit={(e) => void submit(e)} noValidate>
            <h2>Oggetto</h2>
            <label>
              Oggetto del preventivo
              <input name="subject" defaultValue={subject} maxLength={TITLE_MAX} placeholder="es. Rifacimento bagno" autoFocus onChange={() => setError(null)} />
            </label>
            <p className="small-note">Compare in cima al PDF. Vale anche come nome del lavoro nell&apos;app.</p>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button type="submit" className="btn" disabled={busy}>
              {busy ? "Salvataggio…" : "Salva"}
            </button>
          </form>
        </Sheet>
      )}
    </div>
  );
}

/** "a", "a e b", "a, b e c". */
function listText(xs: string[]): string {
  return xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`;
}
