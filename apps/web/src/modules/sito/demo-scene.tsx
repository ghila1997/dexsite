"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { phaseAt, SCENE_MESSAGE, STILL, TIMELINE } from "./scene";

/** La larghezza di un telefono vero: la scheda si disegna cosi' e poi si rimpicciolisce dentro la cornice. */
const APP_WIDTH = 390;

/** Quanta parte del telefono deve vedersi perche' la scena parta. */
const START_RATIO = 0.6;

const REDUCE = "(prefers-reduced-motion: reduce)";
function subscribeReduce(onChange: () => void) {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
const prefersReduce = () => window.matchMedia(REDUCE).matches;

/**
 * La scheda nel telefono e' una seconda pagina: la carica solo a pagina gia' pronta, quando il telefono
 * e' vicino allo schermo e il browser e' libero. Cosi' non rallenta l'apertura del sito (anche per Google).
 */
function useLoadWhenNear(target: React.RefObject<HTMLElement | null>) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = target.current;
    if (!el) return;
    let io: IntersectionObserver | null = null;
    let idle = 0;
    const later = (fn: () => void): number =>
      typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(fn, { timeout: 1500 }) : window.setTimeout(fn, 200);
    const watch = () => {
      io = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          io?.disconnect();
          idle = later(() => setReady(true));
        },
        { rootMargin: "600px 0px" },
      );
      io.observe(el);
    };
    if (document.readyState === "complete") watch();
    else window.addEventListener("load", watch, { once: true });
    return () => {
      window.removeEventListener("load", watch);
      io?.disconnect();
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
  }, [target]);
  return ready;
}

const STEPS = [
  { n: "1", label: "Parli" },
  { n: "2", label: "Controlli" },
  { n: "3", label: "Invii" },
];

/** Sotto il telefono: cosa sta succedendo nella scena. */
function caption(t: number): string {
  if (t >= TIMELINE.recStart && t < TIMELINE.tapStop) return "Parli come a un collega, mentre giri le stanze";
  if (t < TIMELINE.recStart) return "Tocchi il microfono e parli";
  if (t < TIMELINE.rows[0]) return "Dexsite trascrive il vocale e lo divide in righe";
  if (t < TIMELINE.tapSend) return "Righe con i tuoi prezzi, costi e margine";
  if (t < TIMELINE.sent) return "Il PDF è pronto: lo mandi su WhatsApp o per email";
  return "Preventivo inviato";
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
  const live = useLoadWhenNear(phone);
  const [shownFrame, setShownFrame] = useState(false);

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
    if (!live || !iframe) return;
    let raf = 0;
    let start = 0;
    let shown = 0;
    let inView = false;

    const send = (value: number) => iframe.contentWindow?.postMessage({ type: SCENE_MESSAGE, t: value }, window.location.origin);
    // La scheda appena caricata riceve subito il momento da mostrare (poi il tempo arriva a ogni fotogramma).
    const onLoad = () => send(reduce ? STILL : shown);
    // Appena la scheda e' caricata compare, con una dissolvenza (prima resta lo schermo spento).
    const onLoaded = () => {
      onLoad();
      setShownFrame(true);
    };
    iframe.addEventListener("load", onLoaded);
    onLoad();
    if (reduce) return () => iframe.removeEventListener("load", onLoaded);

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
      iframe.removeEventListener("load", onLoaded);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [reduce, live]);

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
            {live && (
            <iframe
              ref={frame}
              src="/sito/demo"
              className={shownFrame ? "on" : undefined}
              title="Dexsite: la scheda del sopralluogo, dal vocale al preventivo inviato"
              tabIndex={-1}
              aria-hidden="true"
              style={
                fit
                  ? { width: APP_WIDTH, height: fit.height, transform: `scale(${fit.scale})` }
                  : { width: APP_WIDTH, visibility: "hidden" }
              }
            />
            )}
          </div>
        </div>
      </div>

      <p className="sc-caption" aria-hidden="true">
        {reduce ? "Dal vocale al preventivo, in un minuto" : cap}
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
