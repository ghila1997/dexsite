"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { phaseAt, SCENE_MESSAGE, SCENE_TRANSCRIPT, STILL, TIMELINE, wordsAt } from "./scene";

const WORDS = SCENE_TRANSCRIPT.split(" ");
/** La larghezza di un telefono vero: la scheda si disegna cosi' e poi si rimpicciolisce dentro la cornice. */
const APP_WIDTH = 390;
/** Le parole dei sottotitoli che restano visibili mentre si parla. */
const CAPTION_WORDS = 9;

/** Quanta parte del telefono deve vedersi perche' la scena parta. */
const START_RATIO = 0.6;

const REDUCE = "(prefers-reduced-motion: reduce)";
function subscribeReduce(onChange: () => void) {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
const prefersReduce = () => window.matchMedia(REDUCE).matches;

const STEPS = [
  { n: "1", label: "Parli" },
  { n: "2", label: "Controlli" },
  { n: "3", label: "Invii" },
];

/** Sotto il telefono: cosa dice l'artigiano mentre registra, poi cosa sta succedendo. */
function caption(t: number): { text: string; spoken: boolean } {
  if (t >= TIMELINE.recStart && t < TIMELINE.tapStop) {
    const n = wordsAt(t, WORDS.length);
    return { text: `«${WORDS.slice(Math.max(0, n - CAPTION_WORDS), n).join(" ")}»`, spoken: true };
  }
  if (t < TIMELINE.recStart) return { text: "Tocchi il microfono e parli", spoken: false };
  if (t < TIMELINE.rows[0]) return { text: "Dexsite trascrive il vocale e lo divide in righe", spoken: false };
  if (t < TIMELINE.tapSend) return { text: "Righe con i tuoi prezzi, costi e margine", spoken: false };
  if (t < TIMELINE.sent) return { text: "Il PDF è pronto: lo mandi su WhatsApp o per email", spoken: false };
  return { text: "Preventivo inviato", spoken: false };
}

/**
 * Il telefono della presentazione. Dentro c'e' la scheda vera dell'app (la pagina /sito/demo, con dati inventati):
 * questa parte decide il tempo, lo manda alla scheda e scrive i sottotitoli. Gira solo quando si vede;
 * parte quando si vede per buona parte; con "riduci movimento" resta ferma sulle righe pronte.
 */
export function DemoScene() {
  const reduce = useSyncExternalStore(subscribeReduce, prefersReduce, () => false);
  // Prima di partire: la scheda all'inizio, col microfono pronto (con "riduci movimento": ferma sulle righe).
  const [t, setT] = useState(0);
  const shownT = reduce ? STILL : t;
  const phone = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [fit, setFit] = useState<{ scale: number; height: number } | null>(null);

  // La scheda larga come un telefono, rimpicciolita fino a riempire lo schermo della cornice.
  useEffect(() => {
    const el = screen.current;
    if (!el) return;
    const measure = () => {
      const scale = el.clientWidth / APP_WIDTH;
      if (scale > 0) setFit({ scale, height: el.clientHeight / scale });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const iframe = frame.current;
    let raf = 0;
    let start = 0;
    let shown = 0;
    let inView = false;

    const send = (value: number) => iframe?.contentWindow?.postMessage({ type: SCENE_MESSAGE, t: value }, window.location.origin);
    // La scheda appena caricata riceve subito il momento da mostrare (poi il tempo arriva a ogni fotogramma).
    const onLoad = () => send(reduce ? STILL : shown);
    iframe?.addEventListener("load", onLoad);
    onLoad();
    if (reduce) return () => iframe?.removeEventListener("load", onLoad);

    const tick = (now: number) => {
      if (!start) start = now - shown;
      shown = (now - start) % TIMELINE.loop;
      setT(shown);
      send(shown);
      raf = requestAnimationFrame(tick);
    };
    const play = () => {
      if (raf || !inView || document.hidden) return;
      start = 0;
      raf = requestAnimationFrame(tick);
    };
    const pause = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    // Parte quando si vede il telefono per buona parte (non appena ne spunta un bordo); scorrendo via si ferma
    // e tornando riprende; uscito del tutto dallo schermo, la volta dopo ricomincia dall'inizio.
    const io = new IntersectionObserver(
      ([e]) => {
        inView = e.intersectionRatio >= START_RATIO;
        if (inView) return play();
        pause();
        if (!e.isIntersecting && shown !== 0) {
          shown = 0;
          setT(0);
          send(0);
        }
      },
      { threshold: [0, START_RATIO] },
    );
    if (phone.current) io.observe(phone.current);
    const onVis = () => (document.hidden ? pause() : play());
    document.addEventListener("visibilitychange", onVis);
    return () => {
      pause();
      io.disconnect();
      iframe?.removeEventListener("load", onLoad);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [reduce]);

  const phase = phaseAt(shownT);
  const cap = caption(shownT);

  return (
    <div className="sc">
      <div className="sc-phone" ref={phone}>
        <div className="sc-screen">
          <div className="sc-status" aria-hidden="true">
            <span>9:41</span>
            <span className="sc-island" />
            <span className="sc-battery" />
          </div>
          <div className="sc-app" ref={screen}>
            <iframe
              ref={frame}
              src="/sito/demo"
              title="Dexsite: la scheda del sopralluogo, dal vocale al preventivo inviato"
              tabIndex={-1}
              aria-hidden="true"
              loading="eager"
              style={
                fit
                  ? { width: APP_WIDTH, height: fit.height, transform: `scale(${fit.scale})` }
                  : { width: APP_WIDTH, visibility: "hidden" }
              }
            />
          </div>
        </div>
      </div>

      <p className={`sc-caption${cap.spoken ? " spoken" : ""}`} aria-hidden="true">
        {reduce ? "Dal vocale al preventivo, in un minuto" : cap.text}
      </p>

      <ol className="sc-steps">
        {STEPS.map((s, i) => (
          <li key={s.n} className={reduce || i === phase ? "on" : ""}>
            <span>{s.n}</span>
            {s.label}
          </li>
        ))}
      </ol>
    </div>
  );
}
