"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { shrinkPhoto } from "@/modules/foto/shrink";
import { MAX_BODY, screenshotError, type FeedbackKind } from "./feedback";
import type { FeedbackOpen } from "./open";
import { deviceInfo, readTrail } from "./trail-store";

const TEXT: Record<FeedbackKind, { title: string; label: string; placeholder: string }> = {
  problem: { title: "Segnala un problema", label: "Cosa non va?", placeholder: "Es. il totale non cambia dopo lo sconto" },
  idea: { title: "Proponi un'idea", label: "Cosa ti servirebbe?", placeholder: "Es. mettere le foto nel PDF" },
};

const draftKey = (kind: FeedbackKind) => `dexsite:feedback-draft:${kind}`;

function readDraft(kind: FeedbackKind): string {
  try {
    return localStorage.getItem(draftKey(kind)) ?? "";
  } catch {
    return "";
  }
}

function writeDraft(kind: FeedbackKind, text: string) {
  try {
    if (text) localStorage.setItem(draftKey(kind), text);
    else localStorage.removeItem(draftKey(kind));
  } catch {
    // niente
  }
}

/** Riduce lo screenshot come le foto (lato lungo 1600, JPEG); se il formato non si legge, va com'e' se e' accettato. */
async function prepare(file: Blob): Promise<Blob> {
  try {
    return await shrinkPhoto(file);
  } catch {
    return file;
  }
}

/**
 * Il modulo dei pareri: testo, screenshot facoltativo (dalla galleria o gia' fatto dall'app degli store) e,
 * da soli, le ultime schermate, gli errori recenti e il telefono. Quello che si scrive resta come bozza
 * se si esce (per esempio per fare lo screenshot).
 */
export function FeedbackSheet({ kind, from, title, digest, screenshot, onClose }: FeedbackOpen & { onClose: () => void }) {
  const t = TEXT[kind];
  const [body, setBody] = useState(() => readDraft(kind));
  const [image, setImage] = useState<Blob | null>(screenshot ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement>(null);
  const preview = usePreview(image);

  function edit(text: string) {
    setBody(text);
    setError(null);
    writeDraft(kind, text);
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    const ready = await prepare(file);
    const err = screenshotError({ size: ready.size, type: ready.type });
    if (err) return setError(err);
    setError(null);
    setImage(ready);
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text) return setError(kind === "problem" ? "Scrivi cosa non va." : "Scrivi la tua idea.");
    setBusy(true);
    setError(null);
    const trail = readTrail();
    const form = new FormData();
    form.set("kind", kind);
    form.set("body", text);
    form.set("context", JSON.stringify({ pages: trail.pages, errors: trail.errors, device: deviceInfo(), from, digest }));
    if (image) form.set("screenshot", image, "screenshot.jpg");
    try {
      const res = await fetch("/api/feedback", { method: "POST", body: form });
      const out = (await res.json().catch(() => ({}))) as { error?: string; email?: string | null };
      if (!res.ok) {
        setBusy(false);
        return setError(out.error ?? "Impossibile inviare il messaggio. Riprova tra poco.");
      }
      writeDraft(kind, "");
      setSentTo(out.email ?? null);
    } catch {
      setBusy(false);
      setError("Nessuna connessione. Quello che hai scritto resta qui: riprova appena c'è rete.");
    }
  }

  if (sentTo !== undefined) {
    return (
      <Sheet title="Messaggio inviato" onClose={onClose}>
        <div className="fb-done">
          <span className="fb-done-ico" aria-hidden="true">
            <Icon name="check" size={28} />
          </span>
          <h2>Ricevuto, grazie</h2>
          <p className="muted">
            {sentTo ? (
              <>
                Ti rispondiamo per mail a <b>{sentTo}</b>.
              </>
            ) : (
              "Ti rispondiamo per mail."
            )}
          </p>
          <button type="button" className="btn wide" onClick={onClose}>
            Torna all&apos;app
          </button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title={title ?? t.title} onClose={onClose}>
      <h2>{title ?? t.title}</h2>
      <form className="form fb-form" onSubmit={(e) => void send(e)} noValidate>
        <label>
          {t.label}
          <textarea
            value={body}
            onChange={(e) => edit(e.target.value)}
            placeholder={t.placeholder}
            maxLength={MAX_BODY}
            rows={5}
          />
        </label>

        {preview ? (
          <div className="fb-shot">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Screenshot allegato" />
            <button type="button" className="btn ghost small" onClick={() => setImage(null)}>
              Togli
            </button>
          </div>
        ) : (
          <button type="button" className="fb-add" onClick={() => fileRef.current?.click()}>
            <span className="set-ico" aria-hidden="true">
              <Icon name="image" size={18} />
            </span>
            <span className="row-text">
              <span className="row-title">Aggiungi screenshot</span>
              <span className="row-sub">
                {kind === "problem"
                  ? "Fallo con i tasti del telefono e torna qui: quello che hai scritto resta"
                  : "Facoltativo: un'immagine che aiuta a capire"}
              </span>
            </span>
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void pick(e.target.files?.[0])} />

        <p className="fb-note muted">Insieme al messaggio inviamo le ultime schermate che hai aperto e il tipo di telefono, per capire meglio.</p>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn wide" disabled={busy}>
          {busy ? "Invio…" : "Invia"}
        </button>
      </form>
    </Sheet>
  );
}

function usePreview(image: Blob | null): string | null {
  const url = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);
  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url]);
  return url;
}
