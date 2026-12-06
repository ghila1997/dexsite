"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { parseDecimal } from "@/modules/prezzi/format";

type Props = {
  ownerId: string;
  initial: { hourlyRate: number | null; dailyRate: number | null; cost: number | null };
};

const show = (n: number | null) => (n !== null ? String(n).replace(".", ",") : "");

/**
 * Manodopera nel profilo: due tariffe al cliente indipendenti (a ora e a giornata) e, facoltativo, quanto costa
 * un'ora all'artigiano. Le tariffe si copiano nei nuovi preventivi; il costo serve solo per il margine.
 */
export function HourlyCostForm({ ownerId, initial }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const f = new FormData(e.currentTarget);
    const hourly = parseDecimal(String(f.get("hourly_rate") ?? ""));
    const daily = parseDecimal(String(f.get("daily_rate") ?? ""));
    const cost = parseDecimal(String(f.get("hourly_cost") ?? ""));
    if (hourly === undefined || daily === undefined || cost === undefined) {
      return setMessage({ ok: false, text: "Scrivi dei numeri, es. 40 o 32,50." });
    }
    const { error } = await createClient()
      .from("profiles")
      .update({ hourly_rate: hourly, daily_rate: daily, hourly_cost: cost })
      .eq("owner_id", ownerId);
    if (error) return setMessage({ ok: false, text: "Non riesco a salvare. Riprova." });
    setMessage({ ok: true, text: "Salvato. Vale per i prossimi preventivi; in quelli già creati le tariffe si cambiano dal preventivo." });
    router.refresh();
  }

  return (
    <form className="form card" onSubmit={save} noValidate>
      <strong>Manodopera</strong>
      <div className="row">
        <label>
          Tariffa a ora (€)
          <input name="hourly_rate" inputMode="decimal" defaultValue={show(initial.hourlyRate)} placeholder="es. 40" />
        </label>
        <label>
          Tariffa a giornata (€)
          <input name="daily_rate" inputMode="decimal" defaultValue={show(initial.dailyRate)} placeholder="es. 250" />
        </label>
      </div>
      <span className="muted">
        Quanto fai pagare, tutte e due facoltative. Se dici &quot;4 ore&quot; si usa la tariffa a ora, se dici &quot;3 giornate&quot; quella a
        giornata: niente conversioni. Ogni nuovo sopralluogo ha già una voce &quot;Manodopera&quot;.
      </span>

      <label htmlFor="hourly-cost">Quanto ti costa un&apos;ora (€, facoltativo)</label>
      <input id="hourly-cost" name="hourly_cost" inputMode="decimal" defaultValue={show(initial.cost)} placeholder="anche vuoto" />
      <details>
        <summary>ⓘ Come si calcola</summary>
        <p className="muted">
          Non è quanto fai pagare, ma quanto ti costa un&apos;ora di lavoro. Serve solo a vedere il tuo margine, il cliente non lo vede mai.
          Per le giornate si contano 8 ore.
        </p>
        <p className="muted">
          Somma i costi di un anno: quello che vuoi guadagnare, contributi, furgone, assicurazione, attrezzi, commercialista, telefono.
          Dividi per le ore che fatturi davvero: tolti viaggi, sopralluoghi, preventivi e giorni fermi, sono circa 1200-1400, non 2000.
        </p>
        <p className="muted">Esempio: 45.000 € l&apos;anno ÷ 1.300 ore ≈ 35 € l&apos;ora.</p>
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
