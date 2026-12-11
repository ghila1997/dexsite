"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Icon } from "@/modules/aspetto/icons";
import { pdfFileName } from "@/modules/invio/data";
import { formatEuro, formatPct } from "@/modules/prezzi/format";
import {
  countUp,
  recSecondsAt,
  rowAmount,
  rowFacts,
  SCENE_CLIENT,
  SCENE_MESSAGE,
  SCENE_ROWS,
  SCENE_TRANSCRIPT,
  sceneTotals,
  TIMELINE,
  wordsAt,
} from "./scene";

const TOTALS = sceneTotals();
const WORDS = SCENE_TRANSCRIPT.split(" ");
const TABS = ["Lavori", "Attività", "Note", "Foto", "Vocali"] as const;

/** La data di oggi letta solo sul telefono di chi guarda (la pagina si prepara in anticipo, senza data). */
const noSubscribe = () => () => {};
function useToday(): { day: string; year: number } | null {
  const day = useSyncExternalStore(
    noSubscribe,
    () => new Date().toLocaleDateString("it-IT", { day: "numeric", month: "short" }),
    () => null,
  );
  const year = useSyncExternalStore(noSubscribe, () => new Date().getFullYear(), () => null);
  return day && year ? { day, year } : null;
}

function clock(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Il tocco del dito: per un attimo il pulsante si abbassa e si accende un anello. */
function pressed(t: number, at: number): boolean {
  return t >= at - 220 && t < at + 80;
}

/**
 * La scheda del sopralluogo dell'app, disegnata con le stesse classi e le stesse scritte dei componenti veri
 * (InspectionScreen, InternalTotalsCard, DocumentView, InspectionControls, SendSheet) ma con dati inventati
 * e senza account. Vive in una pagina a parte (/sito/demo) mostrata dentro il telefono della presentazione:
 * cosi' ha la larghezza di un telefono e i pannelli fissi dell'app si comportano come nell'app.
 * Il tempo lo decide la pagina che la contiene; da sola resta all'inizio.
 */
export function DemoApp() {
  // Finche' la pagina fuori non manda il tempo: la scheda all'inizio.
  const [t, setT] = useState(0);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data as { type?: string; t?: number } | null;
      if (d?.type === SCENE_MESSAGE && typeof d.t === "number") setT(d.t);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const recording = t >= TIMELINE.recStart && t < TIMELINE.recEnd;
  const words = wordsAt(t, WORDS.length);
  const hasNote = t >= TIMELINE.recEnd;
  const working = hasNote && t < TIMELINE.rows[0];
  const rowsShown = TIMELINE.rows.filter((at) => t >= at).length;
  const hasTask = t >= TIMELINE.task;
  const titled = rowsShown > 0;
  const sheetOpen = t >= TIMELINE.sheet && t < TIMELINE.sent;
  const pdfReady = t >= TIMELINE.pdfReady;
  const sent = t >= TIMELINE.sent;
  // Fine giro: si spegne, e al ritorno a 0 si riaccende (transizione in demo.css).
  const fading = t > TIMELINE.loop - TIMELINE.fade;

  // Come nell'app: arrivate le righe la scheda scorre fino all'ultima; inviato, torna su a mostrare «Inviato».
  const scrolled = rowsShown >= 2 && !sent;
  useEffect(() => {
    const el = document.scrollingElement;
    if (!el) return;
    el.scrollTo({ top: scrolled ? el.scrollHeight : 0, behavior: scrolled || sent ? "smooth" : "auto" });
  }, [scrolled, sent, rowsShown]);

  const from = TIMELINE.rows[0];
  const dur = TIMELINE.task - from;
  const taxable = countUp(t, from, dur, TOTALS.taxable);
  const cost = countUp(t, from, dur, TOTALS.cost);
  const margin = countUp(t, from, dur, TOTALS.margin);
  const counts: Record<(typeof TABS)[number], number> = {
    Lavori: rowsShown,
    Attività: hasTask ? 1 : 0,
    Note: 0,
    Foto: 0,
    Vocali: hasNote ? 1 : 0,
  };
  const today = useToday();

  return (
    <div className={`demo${fading ? " demo-fade" : ""}`}>
      <main className="page with-dock">
        <header className="topbar job-bar">
          <a className="cb" tabIndex={-1}>
            <Icon name="back" />
          </a>
          <div className="ttl">
            <span>{SCENE_CLIENT.name}</span>
            <button type="button" tabIndex={-1} className={`title-edit${titled ? "" : " provisional"}`}>
              {titled ? SCENE_CLIENT.title : "Dai un nome al lavoro"}
            </button>
            <small>
              <a className="map-link" tabIndex={-1}>{SCENE_CLIENT.address}</a>
              {today && ` · ${today.day}`}
            </small>
          </div>
          <button type="button" tabIndex={-1} className="cb">
            <Icon name="dots" />
          </button>
        </header>

        <section className="tile hero summary">
          <div className="sum-row">
            <button type="button" tabIndex={-1} className="sum-open">
              <span className="sum-price">
                <strong className="num">{formatEuro(taxable)}</strong>
                <span className="muted">IVA esclusa</span>
                <span className="sum-chev">
                  <Icon name="next" size={16} />
                </span>
              </span>
              <span className="sum-costs">
                <span>
                  <span className="muted">Costi</span> <b className="num">{formatEuro(cost)}</b>
                </span>
                <span>
                  <span className="muted">Margine</span>{" "}
                  <b className="num accent">
                    {formatEuro(margin)}
                    {margin > 0 ? ` · ${formatPct(margin / Math.max(taxable, 1))}` : ""}
                  </b>
                </span>
              </span>
            </button>
            <button type="button" tabIndex={-1} className={`status-pop${sent ? " pill-sent" : " pill-draft"}`}>
              {sent ? "Inviato" : "Bozza"} <Icon name="chevron" size={14} />
            </button>
          </div>
        </section>

        {working && (
          <section className="tile">
            <div className="live">
              <span className="cb acc">
                <Icon name="mic" />
              </span>
              <span className="live-t">
                <b>Vocale 1</b>
                <span className="muted">{t < TIMELINE.extracting ? "Trascrizione in corso…" : "Aggiornamento in corso…"}</span>
              </span>
            </div>
          </section>
        )}

        <section className="stack">
          <div className="tabs doc-tabs">
            {TABS.map((tab) => (
              <button type="button" tabIndex={-1} key={tab} className="tab" role="tab" aria-selected={tab === "Lavori"}>
                {tab}
                {counts[tab] > 0 && <span className="tab-n">{counts[tab]}</span>}
              </button>
            ))}
          </div>
          <div className="stack">
            {rowsShown > 0 && (
              <button type="button" tabIndex={-1} className="choice-chip">
                Raggruppa <Icon name="chevron" size={16} />
              </button>
            )}
            {rowsShown === 0 ? (
              <p className="muted empty">Nessuna riga in Lavori.</p>
            ) : (
              <div className="tile group">
                <ul className="rows">
                  {SCENE_ROWS.slice(0, rowsShown).map((r, i) => (
                    <li key={r.title} className="row-item gesture demo-in">
                      <div className="row-slide">
                        <div className="row-line">
                          <button type="button" tabIndex={-1} className="row-open">
                            <span className="row-num num">{i + 1}</span>
                            <span className="row-text">
                              <span className="row-title">{r.title}</span>
                              <span className="row-sub">{rowFacts(r)}</span>
                            </span>
                            <span className="row-amount num">{formatEuro(rowAmount(r))}</span>
                          </button>
                          <button type="button" tabIndex={-1} className="row-handle">
                            <Icon name="grip" size={20} />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="fab-space" />
            <button type="button" tabIndex={-1} className="add-fab">
              <Icon name="plus" size={30} />
            </button>
          </div>
        </section>

        <div className="dock">
          <nav className="dock-bar">
            <a className="dock-slot" tabIndex={-1}>
              <Icon name="doc" />
              Anteprima
            </a>
            <span className="dock-mid">
              <button type="button" tabIndex={-1} className={`dock-mic${pressed(t, TIMELINE.tapMic) ? " demo-press" : ""}`}>
                <Icon name="mic" size={30} />
              </button>
            </span>
            <button type="button" tabIndex={-1} className={`dock-slot acc${pressed(t, TIMELINE.tapSend) ? " demo-press" : ""}`}>
              <Icon name="share" />
              Invia
            </button>
          </nav>
        </div>
      </main>

      {recording && (
        <div className="rec-screen">
          <div className="tile hero rec-main">
            <span className="rec-dot">Registrazione</span>
            <span className="timer num">{clock(recSecondsAt(t))}</span>
            <span className="rec-pulse" />
            {/* Solo nella scena: le parole dette, per far capire che qualcuno sta parlando (l'app mostra il testo dopo). */}
            <div className="demo-words">
              <p>
                {WORDS.slice(0, words).map((w, i) => (
                  <span key={i} className={i >= words - 3 ? "new" : undefined}>
                    {w}{" "}
                  </span>
                ))}
              </p>
            </div>
            <span className="muted">
              Mantieni lo schermo acceso e l&apos;app aperta: uscendo la registrazione si interrompe. Durata massima 5 minuti.
            </span>
          </div>
          <div className="rec-bar">
            <button type="button" tabIndex={-1} className="rec-side">
              <span className="cb">
                <Icon name="close" />
              </span>
              Annulla
            </button>
            <button type="button" tabIndex={-1} className={`rec-stop${pressed(t, TIMELINE.tapStop) ? " demo-press" : ""}`}>
              <i />
            </button>
            <span className="rec-side rec-label">Fine</span>
          </div>
        </div>
      )}

      {sheetOpen && (
        <div className="demo-modal">
          <div className="sheet">
            <div className="sheet-body">
              <div className="sheet-top">
                <span className="grab" />
                <button type="button" tabIndex={-1} className="cb pop-x">
                  <Icon name="close" />
                </button>
              </div>
              <div className="stack send-sheet">
                <h2>Invia al cliente</h2>
                {!pdfReady ? (
                  <p className="muted">Generazione del PDF…</p>
                ) : (
                  <>
                    <p className="send-file">
                      <Icon name="doc" size={18} /> {pdfFileName(`${today?.year ?? ""}-014`, SCENE_CLIENT.name)}
                    </p>
                    <a className="btn ghost" tabIndex={-1}>
                      <Icon name="eye" size={20} /> Vedi PDF
                    </a>
                    <button type="button" tabIndex={-1} className={`btn${pressed(t, TIMELINE.tapShare) ? " demo-press" : ""}`}>
                      <Icon name="share" size={20} /> Condividi
                    </button>
                    <p className="small-note">Scegli come inviarlo (WhatsApp, email…). Dopo l&apos;invio il preventivo risulta «Inviato».</p>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
