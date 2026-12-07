"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pickMimeType } from "./mime";

export const MAX_NOTE_MS = 5 * 60 * 1000;

export function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export type Recorded = { blob: Blob; mime: string; durationMs: number };

/**
 * Registratore condiviso (sopralluogo e microfono della barra): MediaRecorder con il primo formato supportato,
 * massimo 5 minuti, "Annulla" che butta via la registrazione. Allo stop chiama onDone con l'audio.
 */
export function useRecorder(onDone: (r: Recorded) => void | Promise<void>) {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const startedAtRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const discardRef = useRef(false);
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const stopTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  const stop = useCallback(() => {
    stopTimer();
    setRecording(false);
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
  }, [stopTimer]);

  const start = useCallback(async (): Promise<boolean> => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Questo browser non può registrare audio.");
      return false;
    }
    const mime = pickMimeType((t) => MediaRecorder.isTypeSupported(t));
    if (!mime) {
      setError("Nessun formato audio supportato da questo browser.");
      return false;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Microfono non disponibile. Consenti l'accesso al microfono e riprova.");
      return false;
    }

    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (discardRef.current) return;
      const blob = new Blob(chunks, { type: mime });
      if (blob.size === 0) return setError("Registrazione vuota. Riprova.");
      void onDoneRef.current({ blob, mime, durationMs: Date.now() - startedAtRef.current });
    };

    recorderRef.current = recorder;
    streamRef.current = stream;
    discardRef.current = false;
    // Il tempo parte quando il microfono e' davvero aperto (dopo l'eventuale permesso).
    startedAtRef.current = Date.now();
    recorder.start();
    setElapsed(0);
    setRecording(true);
    timerRef.current = setInterval(() => {
      const ms = Date.now() - startedAtRef.current;
      setElapsed(ms);
      if (ms >= MAX_NOTE_MS) stop();
    }, 250);
    return true;
  }, [stop]);

  /** Butta via la registrazione; dopo 3 secondi chiede conferma. Restituisce false se l'utente ci ripensa. */
  const cancel = useCallback((): boolean => {
    const ms = Date.now() - startedAtRef.current;
    if (ms > 3000 && !window.confirm("Annullare la registrazione? Il vocale non verrà salvato.")) return false;
    discardRef.current = true;
    stopTimer();
    setRecording(false);
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
    return true;
  }, [stopTimer]);

  // Se si lascia la pagina durante la registrazione, rilascia il microfono.
  useEffect(
    () => () => {
      stopTimer();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    },
    [stopTimer],
  );

  return { recording, elapsed, error, setError, start, stop, cancel };
}
