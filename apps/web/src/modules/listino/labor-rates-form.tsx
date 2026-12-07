"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { parseDecimal } from "@/modules/prezzi/format";
import { ROUNDINGS, type Rounding } from "@/modules/prezzi/pricing";

type Props = {
  ownerId: string;
  initial: { hourlyRate: number | null; dailyRate: number | null; cost: number | null; markup: number | null; rounding: Rounding };
};

const ROUNDING_LABELS: Record<Rounding, string> = { cent: "Al centesimo", ten_cents: "10 cent", euro: "All'euro" };

const show = (n: number | null) => (n !== null ? String(n).replace(".", ",") : "");

/**
 * I prezzi del listino: ricarico sui materiali, arrotondamento, due tariffe al cliente (a ora e a giornata) e,
 * facoltativo, quanto costa un'ora all'artigiano. Valgono per tutti i preventivi non ancora inviati;
 * il costo serve solo per il margine.
 */
export function LaborRatesForm({ ownerId, initial }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [rounding, setRounding] = useState<Rounding>(initial.rounding);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const f = new FormData(e.currentTarget);
    const hourly = parseDecimal(String(f.get("hourly_rate") ?? ""));
    const daily = parseDecimal(String(f.get("daily_rate") ?? ""));
    const cost = parseDecimal(String(f.get("hourly_cost") ?? ""));
    const markup = parseDecimal(String(f.get("markup") ?? ""));
    if (hourly === undefined || daily === undefined || cost === undefined || markup === undefined) {
      return setMessage({ ok: false, text: "Scrivi dei numeri, es. 40 o 32,50." });
    }
    if (markup !== null && markup > 1000) return setMessage({ ok: false, text: "Il ricarico è una percentuale, es. 20 o 25,5." });
    const { error } = await createClient()
      .from("profiles")
      .update({ hourly_rate: hourly, daily_rate: daily, hourly_cost: cost, default_markup: markup, price_rounding: rounding })
      .eq("owner_id", ownerId);
    if (error) return setMessage({ ok: false, text: "Non riesco a salvare. Riprova." });
    setMessage({ ok: true, text: "Salvato. Vale per tutti i preventivi non ancora inviati." });
    router.refresh();
  }

  return (
    <form className="form card" onSubmit={save} noValidate>
      <strong>Prezzi</strong>
      <label>
        Ricarico sui materiali (%)
        <input name="markup" inputMode="decimal" defaultValue={show(initial.markup)} placeholder="vuoto = al costo" />
      </label>
      <div className="stack-xs">
        <span className="field-label">Arrotonda i prezzi calcolati</span>
        <div className="tabs fill" role="group" aria-label="Arrotondamento">
          {ROUNDINGS.map((r) => (
            <button key={r} type="button" className="tab" aria-pressed={rounding === r} onClick={() => setRounding(r)}>
              {ROUNDING_LABELS[r]}
            </button>
          ))}
        </div>
      </div>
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
        Quanto fai pagare, tutte e due facoltative. Una voce a ore prende la tariffa a ora, una a giornate quella a giornata:
        niente conversioni. Ricarico, arrotondamento e tariffe valgono per tutti i preventivi non ancora inviati; quelli già
        inviati restano come li hai mandati.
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
