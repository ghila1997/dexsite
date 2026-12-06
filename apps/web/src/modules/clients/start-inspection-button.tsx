"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";

export function StartInspectionButton({ siteId, label = "Inizia sopralluogo" }: { siteId: string; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setError(null);
    setBusy(true);
    const { data, error: err } = await createClient()
      .from("inspections")
      .insert({ site_id: siteId })
      .select("id")
      .single();
    if (err || !data) {
      setBusy(false);
      return setError("Non riesco ad aprire il sopralluogo. Riprova.");
    }
    router.push(`/app/sopralluoghi/${data.id}`);
  }

  return (
    <>
      <button type="button" className="btn" onClick={start} disabled={busy}>
        {busy ? "Apertura…" : label}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </>
  );
}
