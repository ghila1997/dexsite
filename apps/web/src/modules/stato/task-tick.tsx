"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";

/** Spunta di un'attivita' (riga `inspection_items` della zona attivita'). Si vede subito, poi si salva. */
export function TaskTick({ id, title, done }: { id: string; title: string; done: boolean }) {
  const refreshData = useRefreshData();
  const [checked, setChecked] = useState(done);
  const [error, setError] = useState(false);

  async function toggle(next: boolean) {
    setChecked(next);
    setError(false);
    const { error: err } = await createClient().from("inspection_items").update({ done: next }).eq("id", id);
    if (err) {
      setChecked(!next);
      return setError(true);
    }
    refreshData();
  }

  return (
    <>
      <input
        type="checkbox"
        className="tick"
        checked={checked}
        aria-label={`Fatta: ${title}`}
        onChange={(e) => void toggle(e.target.checked)}
      />
      {error && (
        <span role="alert" className="error">
          Non salvata
        </span>
      )}
    </>
  );
}
