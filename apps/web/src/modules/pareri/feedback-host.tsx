"use client";

import { useEffect, useRef, useState } from "react";
import { FeedbackSheet } from "./feedback-sheet";
import { onNativeScreenshot } from "./native";
import { FEEDBACK_EVENT, openFeedback, type FeedbackOpen } from "./open";

/** Per quanto resta l'avviso "Vuoi segnalare un problema?" dopo uno screenshot (ms). */
const SHOT_MS = 6000;

/**
 * Nel layout dell'app, una volta sola: mostra il modulo dei pareri sopra qualunque schermata (cosi' la schermata
 * sotto resta com'e') e, nell'app degli store, propone la segnalazione subito dopo uno screenshot.
 */
export function FeedbackHost() {
  const [open, setOpen] = useState<FeedbackOpen | null>(null);
  const [shot, setShot] = useState<{ key: number; image: Blob | null } | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    const onOpen = (e: Event) => {
      setShot(null);
      setOpen((e as CustomEvent<FeedbackOpen>).detail);
    };
    window.addEventListener(FEEDBACK_EVENT, onOpen);
    const stop = onNativeScreenshot((image) => {
      if (timer.current !== null) clearTimeout(timer.current);
      setShot({ key: Date.now(), image });
      timer.current = window.setTimeout(() => setShot(null), SHOT_MS);
    });
    return () => {
      window.removeEventListener(FEEDBACK_EVENT, onOpen);
      stop();
      if (timer.current !== null) clearTimeout(timer.current);
    };
  }, []);

  return (
    <>
      {shot && !open && (
        <div key={shot.key} className="undo-toast shot-toast" role="status">
          <span>Vuoi segnalare un problema?</span>
          <button
            type="button"
            onClick={() => openFeedback({ kind: "problem", from: "screenshot", screenshot: shot.image ?? undefined })}
          >
            Segnala
          </button>
        </div>
      )}
      {open && <FeedbackSheet key={JSON.stringify([open.kind, open.from, open.digest])} {...open} onClose={() => setOpen(null)} />}
    </>
  );
}
