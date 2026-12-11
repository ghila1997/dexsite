"use client";

import { useEffect, useRef, useState } from "react";
import { phaseAt, SCENE_MESSAGE, SCENE_TRANSCRIPT, STILL, TIMELINE, wordsAt } from "./scene";

const WORDS = SCENE_TRANSCRIPT.split(" ");
/** La larghezza di un telefono vero: la scheda si disegna cosi' e poi si rimpicciolisce dentro la cornice. */
const APP_WIDTH = 390;
/** Le parole dei sottotitoli che restano visibili mentre si parla. */
const CAPTION_WORDS = 9;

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
 * con "riduci movimento" resta ferma sulle righe pronte.
 */
export function DemoScene() {
  const [t, setT] = useState<number>(STILL);
  const [still, setStill] = useState(true);
  const root = useRef<HTMLDivElement>(null);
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
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches) return;
    let visible = false;
    let raf = 0;
    let start = 0;
    let shown = 0;

    // La scheda ascolta da quando e' pronta: i primi istanti persi non si notano, il tempo arriva a ogni fotogramma.
    const send = (value: number) =>
      frame.current?.contentWindow?.postMessage({ type: SCENE_MESSAGE, t: value }, window.location.origin);
    const tick = (now: number) => {
      if (!start) start = now - shown;
      shown = (now - start) % TIMELINE.loop;
      setStill(false);
      setT(shown);
      send(shown);
      raf = requestAnimationFrame(tick);
    };
    const play = () => {
      if (raf || !visible || document.hidden) return;
      start = 0;
      raf = requestAnimationFrame(tick);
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

  const phase = phaseAt(t);
  const cap = caption(t);

  return (
    <div className="sc" ref={root}>
      <div className="sc-phone">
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
        {still ? "Dal vocale al preventivo, in un minuto" : cap.text}
      </p>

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
