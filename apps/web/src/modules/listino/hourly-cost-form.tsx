"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { parseDecimal } from "@/modules/prezzi/format";
import { LABOR_UNIT_PER, toLaborUnit, type LaborUnit } from "@/modules/prezzi/pricing";

type Props = {
  ownerId: string;
  initial: { rate: number | null; unit: LaborUnit; cost: number | null };
};

const show = (n: number | null) => (n !== null ? String(n).replace(".", ",") : "");

/**
 * Manodopera nel profilo: tariffa al cliente (a ora o a giornata) e, facoltativo, quanto costa all'artigiano.
 * La tariffa si copia nei nuovi preventivi; il costo serve solo per il margine.
 */
export function HourlyCostForm({ ownerId, initial }: Props) {
  const router = useRouter();
  const [unit, setUnit] = useState<LaborUnit>(initial.unit);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const f = new FormData(e.currentTarget);
    const rate = parseDecimal(String(f.get("hourly_rate") ?? ""));
    const cost = parseDecimal(String(f.get("hourly_cost") ?? ""));
    if (rate === undefined || cost === undefined) return setMessage({ ok: false, text: "Scrivi un numero, es. 35 o 32,50." });
    const { error } = await createClient()
      .from("profiles")
      .update({ hourly_rate: rate, labor_unit: unit, hourly_cost: cost })
      .eq("owner_id", ownerId);
    if (error) return setMessage({ ok: false, text: "Non riesco a salvare. Riprova." });
    setMessage({ ok: true, text: "Salvato. Vale per i prossimi preventivi; in quelli già creati la tariffa si cambia dal preventivo." });
    router.refresh();
  }

  const per = LABOR_UNIT_PER[unit];

  return (
    <form className="form card" onSubmit={save} noValidate>
      <strong>Manodopera</strong>
      <div className="row">
        <label>
          La tua tariffa al cliente (€)
          <input name="hourly_rate" inputMode="decimal" defaultValue={show(initial.rate)} placeholder={unit === "day" ? "es. 250" : "es. 35"} />
        </label>
        <label>
          al
          <select value={unit} onChange={(e) => setUnit(toLaborUnit(e.target.value))}>
            <option value="hour">ora</option>
            <option value="day">giorno</option>
          </select>
        </label>
      </div>
      <span className="muted">Quanto fai pagare. Ogni nuovo sopralluogo ha già una voce &quot;Manodopera&quot; a {unit === "day" ? "giornate" : "ore"} con questa tariffa.</span>

      <label htmlFor="hourly-cost">Quanto ti costa (€ per {per}, facoltativo)</label>
      <input id="hourly-cost" name="hourly_cost" inputMode="decimal" defaultValue={show(initial.cost)} placeholder="anche vuoto" />
      <details>
        <summary>ⓘ Come si calcola</summary>
        <p className="muted">
          Non è quanto fai pagare, ma quanto ti costa {unit === "day" ? "una giornata" : "un'ora"} di lavoro. Serve solo a vedere il tuo
          margine, il cliente non lo vede mai.
        </p>
        <p className="muted">
          Somma i costi di un anno: quello che vuoi guadagnare, contributi, furgone, assicurazione, attrezzi, commercialista, telefono.
          Dividi per {unit === "day" ? "le giornate" : "le ore"} che fatturi davvero: tolti viaggi, sopralluoghi, preventivi e giorni
          fermi, sono circa {unit === "day" ? "160-180 giornate" : "1200-1400 ore"}, non {unit === "day" ? "250" : "2000"}.
        </p>
        <p className="muted">
          Esempio: 45.000 € l&apos;anno ÷ {unit === "day" ? "170 giornate ≈ 265 € a giornata" : "1.300 ore ≈ 35 € l'ora"}.
        </p>
      </details>
      <button type="submit" className="secondary">
        Salva
      </button>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "muted" : "error"}>
          {message.text}
        </p>
      )}
    </form>
  );
}
