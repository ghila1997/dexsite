"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { cleanTitle, TITLE_MAX } from "./title";

/**
 * Il titolo del lavoro in cima alla scheda: si tocca e si riscrive.
 * Scritto a mano diventa "user" e l'AI non lo tocca più; svuotato torna libero per l'AI.
 */
export function TitleEdit({ inspectionId, title, provisional }: { inspectionId: string; title: string | null; provisional: boolean }) {
  const refreshData = useRefreshData();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(provisional ? "" : (title ?? ""));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  // Esc annulla: il blur che arriva quando il campo sparisce non deve salvare.
  const cancelled = useRef(false);

  async function save() {
    if (cancelled.current) return;
    const next = cleanTitle(text);
    if (!provisional && next === title) return setEditing(false);
    setSaving(true);
    setError(false);
    const { data, error: err } = await createClient().rpc("set_inspection_title", {
      p_id: inspectionId,
      p_title: next,
      p_source: next ? "user" : null,
    });
    setSaving(false);
    if (err || data !== true) return setError(true);
    setEditing(false);
    refreshData();
  }

  if (!editing) {
    return (
      <button
        type="button"
        className={`title-edit${provisional ? " provisional" : ""}`}
        onClick={() => {
          setText(provisional ? "" : (title ?? ""));
          cancelled.current = false;
          setEditing(true);
        }}
        aria-label="Cambia il nome del lavoro"
      >
        {title ?? "Dai un nome al lavoro"}
      </button>
    );
  }

  return (
    <form
      className="title-form"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <input
        autoFocus
        value={text}
        maxLength={TITLE_MAX}
        placeholder={title ?? "Es. Rifacimento bagno"}
        aria-label="Nome del lavoro"
        onChange={(e) => setText(e.target.value)}
        onBlur={() => void save()}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          cancelled.current = true;
          setEditing(false);
        }}
        disabled={saving}
      />
      {error && <span className="title-error">Impossibile salvare. Riprova.</span>}
    </form>
  );
}
