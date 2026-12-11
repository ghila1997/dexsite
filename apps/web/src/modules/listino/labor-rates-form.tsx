"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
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
  const refreshData = useRefreshData();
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
      return setMessage({ ok: false, text: "Valori non validi (es. 40 o 32,50)." });
    }
    if (markup !== null && markup > 1000) return setMessage({ ok: false, text: "Ricarico non valido: indica una percentuale (es. 20 o 25,5)." });
    const { error } = await createClient()
      .from("profiles")
      .update({ hourly_rate: hourly, daily_rate: daily, hourly_cost: cost, default_markup: markup, price_rounding: rounding })
      .eq("owner_id", ownerId);
    if (error) return setMessage({ ok: false, text: "Impossibile salvare. Riprova." });
    setMessage({ ok: true, text: "Salvato. Si applica ai preventivi non ancora inviati." });
    refreshData();
  }

  return (
    <form className="form card" onSubmit={save} noValidate>
      <strong>Manodopera e ricarico</strong>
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
        Tariffe di vendita, facoltative. Ricarico, arrotondamento e tariffe si applicano ai preventivi non ancora inviati.
      </span>

      <label htmlFor="hourly-cost">Costo orario (€, facoltativo)</label>
      <input id="hourly-cost" name="hourly_cost" inputMode="decimal" defaultValue={show(initial.cost)} placeholder="anche vuoto" />
      <details>
        <summary>ⓘ Calcolo</summary>
        <p className="muted">
          Il costo di un&apos;ora di lavoro, usato solo per calcolare il margine. Una giornata vale 8 ore.
        </p>
        <p className="muted">
          Costi annui (compenso, contributi, mezzi, assicurazioni, attrezzature, consulenze) divisi per le ore fatturabili, in genere 1.200-1.400.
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
