"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { VAT_RATES } from "@/modules/preventivo/types";

type Props = { ownerId: string; vatRate: number; conditions: string | null };

/** IVA e condizioni predefinite: si copiano in ogni nuovo preventivo, dove si possono cambiare per quel lavoro. */
export function DefaultsForm({ ownerId, vatRate, conditions }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const f = new FormData(e.currentTarget);
    const rate = Number(f.get("vat"));
    if (!(VAT_RATES as readonly number[]).includes(rate)) return setMessage({ ok: false, text: "Scegli un'aliquota." });
    const text = String(f.get("conditions") ?? "").trim();
    const { error } = await createClient()
      .from("profiles")
      .update({ default_vat_rate: rate, default_conditions: text || null })
      .eq("owner_id", ownerId);
    if (error) return setMessage({ ok: false, text: "Non riesco a salvare. Riprova." });
    setMessage({ ok: true, text: "Salvato. Vale per i prossimi preventivi." });
    router.refresh();
  }

  return (
    <form className="form card" onSubmit={save} noValidate>
      <strong>IVA e condizioni</strong>
      <label>
        IVA predefinita
        <select name="vat" defaultValue={vatRate}>
          {VAT_RATES.map((r) => (
            <option key={r} value={r}>
              {r}%
            </option>
          ))}
        </select>
      </label>
      <label>
        Condizioni (pagamento, validità…)
        <textarea name="conditions" rows={4} defaultValue={conditions ?? ""} />
      </label>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "muted" : "error"}>
          {message.text}
        </p>
      )}
      <button type="submit" className="btn">
        Salva
      </button>
    </form>
  );
}
