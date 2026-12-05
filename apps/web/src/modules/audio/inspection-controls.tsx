"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { idbNoteStore } from "./idb-store";
import { pickMimeType } from "./mime";
import { requestProcessing } from "@/modules/documento/process-client";
import { createFlusher, type PendingNote } from "./queue";
import { uploadVoiceNote } from "./upload";

const MAX_NOTE_MS = 5 * 60 * 1000;

function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

type Props = { ownerId: string; inspectionId: string; status: "open" | "closed" };

export function InspectionControls({ ownerId, inspectionId, status }: Props) {
  const router = useRouter();
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const startedAtRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const flush = useMemo(
    () => createFlusher(idbNoteStore, (note) => uploadVoiceNote(createClient(), note)),
    [],
  );

  const refreshPending = useCallback(async () => {
    try {
      const all = await idbNoteStore.getAll();
      setPending(all.filter((n) => n.inspectionId === inspectionId).length);
    } catch {
      // IndexedDB non disponibile: il conteggio resta com'e'.
    }
  }, [inspectionId]);

  const sync = useCallback(async () => {
    const result = await flush();
    await refreshPending();
    if (result.sent.length > 0) {
      router.refresh();
      void requestProcessing(result.sent).then(() => router.refresh());
    }
  }, [flush, refreshPending, router]);

  // Al caricamento e quando torna la rete: invia cio' che e' rimasto in coda.
  useEffect(() => {
    const run = () => {
      void flush().then(async (result) => {
        await refreshPending();
        if (result.sent.length > 0) {
          router.refresh();
          void requestProcessing(result.sent).then(() => router.refresh());
        }
      });
    };
    run();
    window.addEventListener("online", run);
    return () => window.removeEventListener("online", run);
  }, [flush, refreshPending, router]);

  function stopTimer() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  }

  async function start() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      return setError("Questo browser non può registrare audio.");
    }
    const mime = pickMimeType((t) => MediaRecorder.isTypeSupported(t));
    if (!mime) return setError("Nessun formato audio supportato da questo browser.");

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setError("Microfono non disponibile. Consenti l'accesso al microfono e riprova.");
    }

    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      const durationMs = Date.now() - startedAtRef.current;
      const blob = new Blob(chunks, { type: mime });
      if (blob.size === 0) return setError("Registrazione vuota. Riprova.");
      const note: PendingNote = {
        id: crypto.randomUUID(),
        ownerId,
        inspectionId,
        blob,
        mime,
        durationMs,
        createdAt: Date.now(),
        attempts: 0,
      };
      try {
        await idbNoteStore.put(note);
      } catch {
        return setError("Non riesco a salvare il vocale sul telefono. Riprova.");
      }
      await sync();
    };

    recorderRef.current = recorder;
    streamRef.current = stream;
    startedAtRef.current = Date.now();
    recorder.start();
    setElapsed(0);
    setRecording(true);
    timerRef.current = setInterval(() => {
      const ms = Date.now() - startedAtRef.current;
      setElapsed(ms);
      if (ms >= MAX_NOTE_MS) stop();
    }, 250);
  }

  function stop() {
    stopTimer();
    setRecording(false);
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
  }

  // Se si lascia la pagina durante la registrazione, rilascia il microfono.
  useEffect(
    () => () => {
      stopTimer();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  async function closeInspection() {
    setError(null);
    setClosing(true);
    const { error: err } = await createClient()
      .from("inspections")
      .update({ status: "closed", closed_at: new Date().toISOString() })
      .eq("id", inspectionId);
    setClosing(false);
    if (err) return setError("Non riesco a chiudere il sopralluogo. Riprova.");
    router.refresh();
  }

  if (status === "closed") {
    return <p className="muted">Sopralluogo chiuso.</p>;
  }

  return (
    <section className="stack">
      <button
        type="button"
        className={recording ? "rec rec-on" : "rec"}
        onClick={recording ? stop : start}
        aria-pressed={recording}
      >
        {recording ? `■ Stop  ${formatTime(elapsed)}` : "● Registra un vocale"}
      </button>
      <p className="muted">
        Tieni lo schermo acceso e l&apos;app aperta mentre registri: se esci, la registrazione si ferma.
        Massimo 5 minuti per vocale.
      </p>
      {pending > 0 && (
        <p role="status">
          {pending} {pending === 1 ? "vocale" : "vocali"} in attesa di invio. Partono da soli appena c&apos;è rete.
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button
        type="button"
        className="secondary"
        onClick={closeInspection}
        disabled={recording || pending > 0 || closing}
        title={pending > 0 ? "Aspetta che tutti i vocali siano inviati" : undefined}
      >
        {closing ? "Chiusura…" : "Chiudi sopralluogo"}
      </button>
    </section>
  );
}
