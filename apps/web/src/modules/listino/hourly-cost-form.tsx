"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { parseDecimal } from "@/modules/prezzi/format";

/** Quanto ti costa un'ora di lavoro (tu o un operaio: contributi, furgone, attrezzi). Serve per il margine. */
export function HourlyCostForm({ ownerId, initial }: { ownerId: string; initial: number | null }) {
  const router = useRouter();
  const [value, setValue] = useState(initial !== null ? String(initial).replace(".", ",") : "");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    const parsed = parseDecimal(value);
    if (parsed === undefined) return setMessage({ ok: false, text: "Scrivi un numero, es. 30 o 32,50." });
    const { error } = await createClient().from("profiles").update({ hourly_cost: parsed }).eq("owner_id", ownerId);
    if (error) return setMessage({ ok: false, text: "Non riesco a salvare. Riprova." });
    setMessage({ ok: true, text: "Salvato." });
    router.refresh();
  }

  return (
    <form className="form card" onSubmit={save} noValidate>
      <label htmlFor="hourly-cost">Il tuo costo orario (€)</label>
      <span className="muted">Quanto ti costa un&apos;ora di lavoro, non quanto la fai pagare. Serve solo per calcolare il tuo margine.</span>
      <div className="inline-form">
        <input id="hourly-cost" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="es. 30" />
        <button type="submit" className="secondary">
          Salva
        </button>
      </div>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "muted" : "error"}>
          {message.text}
        </p>
      )}
    </form>
  );
}
