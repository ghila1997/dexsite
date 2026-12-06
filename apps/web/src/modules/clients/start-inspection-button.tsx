"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { laborItem } from "@/modules/documento/labor";
import { toLaborUnit } from "@/modules/prezzi/pricing";

export function StartInspectionButton({ siteId }: { siteId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setError(null);
    setBusy(true);
    const supabase = createClient();
    const { data, error: err } = await supabase
      .from("inspections")
      .insert({ site_id: siteId })
      .select("id")
      .single();
    if (err || !data) {
      setBusy(false);
      return setError("Non riesco ad aprire il sopralluogo. Riprova.");
    }
    // Voce Manodopera di partenza: se non riesce, il sopralluogo parte lo stesso.
    const { data: profile } = await supabase.from("profiles").select("labor_unit").maybeSingle();
    await supabase.from("inspection_items").insert(laborItem(data.id, toLaborUnit(profile?.labor_unit)));
    router.push(`/app/sopralluoghi/${data.id}`);
  }

  return (
    <>
      <button type="button" onClick={start} disabled={busy}>
        {busy ? "Apertura…" : "Inizia sopralluogo"}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </>
  );
}
