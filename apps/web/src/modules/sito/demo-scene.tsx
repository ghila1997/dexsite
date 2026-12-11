"use client";

import { useEffect, useRef, useState } from "react";
import { BrandWordmark } from "@/modules/aspetto/brand";
import { Icon } from "@/modules/aspetto/icons";
import { PDF_COLORS } from "@/modules/aspetto/theme";
import {
  countUp,
  euro,
  phaseAt,
  rowAmount,
  SCENE_CLIENT,
  SCENE_ROWS,
  SCENE_TASK,
  SCENE_TRANSCRIPT,
  sceneTotals,
  TIMELINE,
  wordsAt,
} from "./scene";

const WORDS = SCENE_TRANSCRIPT.split(" ");
const TOTALS = sceneTotals();
const BARS = 28;
/** Il vocale vero dura di piu': la scena lo mostra accelerato. */
const SPOKEN_SECONDS = 38;
/** Senza movimento: la scena ferma sul preventivo pronto. */
const STILL = TIMELINE.pdf - 1;

const STEPS = [
  { n: "1", label: "Parli" },
  { n: "2", label: "Controlli" },
  { n: "3", label: "Invii" },
];

/** Altezza di una barra dell'onda: varia nel tempo ma e' sempre la stessa a parita' di istante (niente Math.random). */
function bar(i: number, t: number): number {
  const v =
    Math.sin(i * 1.7 + t / 140) * 0.5 +
    Math.sin(i * 0.6 - t / 230) * 0.35 +
    Math.sin(i * 3.1 + t / 90) * 0.15;
  return 0.18 + Math.abs(v) * 0.82;
}

function clock(seconds: number): string {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Il telefono con Dexsite: parte un vocale, le parole diventano righe con i prezzi, il totale sale,
 * esce il PDF e va su WhatsApp. Gira da solo solo quando si vede; con "riduci movimento" resta fermo sul preventivo.
 */
export function DemoScene() {
  const [t, setT] = useState(STILL);
  const [still, setStill] = useState(true);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches) return;
    let visible = false;
    let raf = 0;
    let start = 0;
    let shown = 0;

    const frame = (now: number) => {
      if (!start) start = now - shown;
      shown = (now - start) % TIMELINE.loop;
      setStill(false);
      setT(shown);
      raf = requestAnimationFrame(frame);
    };
    const play = () => {
      if (raf || !visible || document.hidden) return;
      start = 0;
      raf = requestAnimationFrame(frame);
    };
    const pause = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) play();
      else pause();
    });
    if (root.current) io.observe(root.current);
    const onVis = () => (document.hidden ? pause() : play());
    document.addEventListener("visibilitychange", onVis);
    return () => {
      pause();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const recording = t >= TIMELINE.recStart && t < TIMELINE.recEnd;
  const transcribed = t >= TIMELINE.recEnd;
  const thinking = t >= TIMELINE.thinking && t < TIMELINE.rows[0];
  const words = wordsAt(t, WORDS.length);
  const seconds = recording
    ? ((t - TIMELINE.recStart) / (TIMELINE.recEnd - TIMELINE.recStart)) *
      SPOKEN_SECONDS
    : SPOKEN_SECONDS;
  const rowsShown = TIMELINE.rows.filter((at) => t >= at).length;
  const showTask = t >= TIMELINE.task;
  const showTotal = t >= TIMELINE.total;
  const total = still ? TOTALS.total : countUp(t, TOTALS.total);
  const pdf = t >= TIMELINE.pdf;
  const send = t >= TIMELINE.send;
  const tapped = t >= TIMELINE.tap;
  const sent = t >= TIMELINE.sent;
  const phase = phaseAt(t);
  // Alla fine del giro la schermata si spegne un attimo, cosi' il ritorno all'inizio non si vede.
  const fading =
    !still && (t > TIMELINE.loop - TIMELINE.fade || t < TIMELINE.recStart - 150);

  return (
    <div className="sc" ref={root}>
      <div className="sc-phone" aria-hidden="true">
        <div className="sc-screen">
          <div className="sc-status">
            <span>9:41</span>
            <span className="sc-island" />
            <span className="sc-battery" />
          </div>

          <div className={`sc-stage${fading ? " fade" : ""}`}>
            <header className="sc-head">
              <span className="sc-back">
                <Icon name="back" size={18} />
              </span>
              <div>
                <div className="sc-title">{SCENE_CLIENT.title}</div>
                <div className="sc-sub">
                  {SCENE_CLIENT.name} · {SCENE_CLIENT.address}
                </div>
              </div>
            </header>

            <div className="sc-body">
              <div className={`sc-voice${transcribed ? " heard" : ""}`}>
                <div className="sc-voice-head">
                  <span className={`sc-rec${recording ? " on" : ""}`} />
                  <span>{recording ? "Sto ascoltando" : "Vocale"}</span>
                  <span className="sc-time">{clock(seconds)}</span>
                </div>
                {!transcribed && (
                  <>
                    <div className="sc-wave">
                      {Array.from({ length: BARS }, (_, i) => (
                        <span
                          key={i}
                          style={{
                            transform: `scaleY(${recording ? bar(i, t) : 0.15})`,
                          }}
                        />
                      ))}
                    </div>
                    <p className="sc-words">
                      {WORDS.map((w, i) => (
                        <span
                          key={i}
                          className={
                            i < words ? (i >= words - 3 ? "new" : "in") : ""
                          }
                        >
                          {w}{" "}
                        </span>
                      ))}
                    </p>
                  </>
                )}
                {transcribed && (
                  <p className="sc-voice-done">
                    «{WORDS.slice(0, 9).join(" ")}…»
                  </p>
                )}
              </div>

              {thinking && (
                <div className="sc-thinking">
                  <span />
                  <span />
                  <span />
                  Divido in righe
                </div>
              )}

              <ol className="sc-rows">
                {SCENE_ROWS.map((r, i) => (
                  <li key={r.title} className={i < rowsShown ? "in" : ""}>
                    <span className="sc-n">{i + 1}</span>
                    <div className="sc-row-main">
                      <div className="sc-row-title">{r.title}</div>
                      <div className="sc-row-sub">
                        {r.qty === null
                          ? r.detail
                          : `${r.qty} ${r.unit} × ${euro(r.price)}`}
                      </div>
                    </div>
                    <div className="sc-amount">{euro(rowAmount(r))}</div>
                  </li>
                ))}
              </ol>

              <div className={`sc-task${showTask ? " in" : ""}`}>
                <Icon name="clock" size={16} />
                <span>{SCENE_TASK}</span>
                <em>domani</em>
              </div>

              <div className={`sc-total${showTotal ? " in" : ""}`}>
                <span>Totale con IVA</span>
                <strong>{euro(total)}</strong>
              </div>
            </div>

            <div className="sc-dock">
              <span className="sc-dock-btn">
                <Icon name="doc" size={18} />
              </span>
              <span className={`sc-key${recording ? " rec" : ""}`}>
                {recording ? (
                  <span className="sc-stop" />
                ) : (
                  <Icon name="mic" size={24} />
                )}
              </span>
              <span className={`sc-dock-btn send${pdf ? " lit" : ""}`}>
                <Icon name="share" size={18} />
              </span>
            </div>

            <div
              className={`sc-pdf${pdf ? " in" : ""}`}
              style={{
                background: PDF_COLORS.tint,
                color: PDF_COLORS.ink,
                borderColor: PDF_COLORS.rule,
              }}
            >
              <div className="sc-paper" style={{ color: PDF_COLORS.body }}>
                <div className="sc-paper-head">
                  <span
                    className="sc-paper-firm"
                    style={{ color: PDF_COLORS.ink }}
                  >
                    Rossi Imbiancature
                  </span>
                  <span style={{ color: PDF_COLORS.soft }}>
                    Preventivo n. 12
                  </span>
                </div>
                <div
                  className="sc-paper-to"
                  style={{ borderColor: PDF_COLORS.line }}
                >
                  <span style={{ color: PDF_COLORS.faint }}>Cliente</span>
                  <b style={{ color: PDF_COLORS.ink }}>{SCENE_CLIENT.name}</b>
                  <span>{SCENE_CLIENT.address}</span>
                </div>
                <div
                  className="sc-paper-subject"
                  style={{ color: PDF_COLORS.ink }}
                >
                  {SCENE_CLIENT.title}
                </div>
                {SCENE_ROWS.map((r, i) => (
                  <div
                    key={r.title}
                    className="sc-paper-row"
                    style={{ borderColor: PDF_COLORS.line }}
                  >
                    <span>
                      {i + 1}. {r.title}
                    </span>
                    <b style={{ color: PDF_COLORS.ink }}>
                      {euro(rowAmount(r))}
                    </b>
                  </div>
                ))}
                <div
                  className="sc-paper-total"
                  style={{
                    borderColor: PDF_COLORS.rule,
                    color: PDF_COLORS.ink,
                  }}
                >
                  <span>Totale</span>
                  <b>{euro(TOTALS.total)}</b>
                </div>
                <div
                  className="sc-paper-sign"
                  style={{ color: PDF_COLORS.faint }}
                >
                  Firma per accettazione
                </div>
                <div
                  className="sc-paper-foot"
                  style={{ color: PDF_COLORS.faint }}
                >
                  Preparato con <BrandWordmark />
                </div>
              </div>
            </div>

            <div className={`sc-sheet${send ? " in" : ""}`}>
              <div className="sc-grab" />
              <div className="sc-sheet-title">Invia ad {SCENE_CLIENT.name}</div>
              <div className={`sc-option${tapped ? " tap" : ""}`}>
                <Icon name="chat" size={18} />
                WhatsApp
              </div>
              <div className="sc-option">
                <Icon name="mail" size={18} />
                Email
              </div>
            </div>

            <div className={`sc-sent${sent ? " in" : ""}`}>
              <Icon name="check" size={18} />
              Preventivo inviato
            </div>
          </div>
        </div>
      </div>

      <ol className="sc-steps">
        {STEPS.map((s, i) => (
          <li key={s.n} className={still || i === phase ? "on" : ""}>
            <span>{s.n}</span>
            {s.label}
          </li>
        ))}
      </ol>
    </div>
  );
}
