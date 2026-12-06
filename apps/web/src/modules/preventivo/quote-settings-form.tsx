"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { parseDecimal } from "@/modules/prezzi/format";
import { LABOR_UNIT_PER, toLaborUnit, toRounding, type LaborUnit, type Rounding } from "@/modules/prezzi/pricing";
import { toVatRate } from "./settings";
import { VAT_RATES, type QuoteSettings, type VatRate } from "./types";

type Props = {
  quoteId: string;
  ownerId: string;
  settings: QuoteSettings;
  /** Il raggruppamento per ambiente ha senso solo se almeno una voce ha un ambiente. */
  hasRooms: boolean;
  defaults: { vatRate: VatRate; conditions: string | null };
};

const VAT_LABELS: Record<VatRate, string> = {
  22: "22% (ordinaria)",
  10: "10% (manutenzione e ristrutturazione abitazioni)",
  4: "4%",
  0: "0% (esente, reverse charge…)",
};

const ROUNDING_LABELS: Record<Rounding, string> = {
  cent: "al centesimo (12,37 €)",
  ten_cents: "ai 10 centesimi (12,40 €)",
  euro: "all'euro (12 €)",
};

function textOrNull(v: FormDataEntryValue | null): string | null {
  const t = String(v ?? "").trim();
  return t === "" ? null : t;
}

export function QuoteSettingsForm({ quoteId, ownerId, settings, hasRooms, defaults }: Props) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // Cambiando unita' la tariffa si svuota: 250 €/giorno non e' 250 €/ora.
  const [unit, setUnit] = useState<LaborUnit>(settings.laborUnit);
  const [rateText, setRateText] = useState(settings.rate !== null ? String(settings.rate).replace(".", ",") : "");

  function read(form: HTMLFormElement) {
    const f = new FormData(form);
    const discount = parseDecimal(String(f.get("discount") ?? ""));
    const markup = parseDecimal(String(f.get("material_markup") ?? ""));
    const rate = parseDecimal(String(f.get("hourly_rate") ?? ""));
    return {
      discount,
      markup,
      rate,
      patch: {
        material_markup: markup ?? null,
        hourly_rate: rate ?? null,
        labor_unit: toLaborUnit(f.get("labor_unit")),
        price_rounding: toRounding(f.get("price_rounding")),
        group_mode: f.get("group_mode") === "room" ? "room" : "none",
        vat_rate: toVatRate(Number(f.get("vat_rate"))),
        discount: discount ?? null,
        included_notes: textOrNull(f.get("included_notes")),
        excluded_notes: textOrNull(f.get("excluded_notes")),
        conditions: textOrNull(f.get("conditions")),
      },
    };
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    const { discount, markup, rate, patch } = read(e.currentTarget);
    if (discount === undefined) return setMessage({ ok: false, text: "Lo sconto deve essere un numero in euro, es. 50 o 49,90." });
    if (markup === undefined || (markup !== null && markup > 1000)) {
      return setMessage({ ok: false, text: "Il ricarico deve essere una percentuale, es. 0, 20 o 25,5." });
    }
    if (rate === undefined) return setMessage({ ok: false, text: "La tariffa deve essere un numero in euro, es. 35 o 250." });
    setBusy(true);
    const { error } = await createClient().from("quotes").update(patch).eq("id", quoteId);
    setBusy(false);
    if (error) return setMessage({ ok: false, text: "Non riesco a salvare. Riprova." });
    setMessage({ ok: true, text: "Salvato." });
    router.refresh();
  }

  async function saveDefaults(form: HTMLFormElement | null) {
    if (!form) return;
    setMessage(null);
    const { patch } = read(form);
    setBusy(true);
    const { error } = await createClient()
      .from("profiles")
      .update({ default_vat_rate: patch.vat_rate, default_conditions: patch.conditions })
      .eq("owner_id", ownerId);
    setBusy(false);
    if (error) return setMessage({ ok: false, text: "Non riesco a salvare i predefiniti. Riprova." });
    setMessage({ ok: true, text: "IVA e condizioni saranno già compilate nei prossimi preventivi." });
    router.refresh();
  }

  const isDefault = settings.vatRate === defaults.vatRate && (settings.conditions ?? "") === (defaults.conditions ?? "");

  const per = LABOR_UNIT_PER[unit];

  return (
    <form className="form card quote-form" onSubmit={save} noValidate>
      <strong>Prezzi di questo lavoro</strong>
      <div className="row">
        <label>
          Ricarico materiali (%)
          <input name="material_markup" inputMode="decimal" defaultValue={settings.markup ?? ""} placeholder="0 = al costo" />
        </label>
        <label>
          Tariffa (€)
          <input name="hourly_rate" inputMode="decimal" value={rateText} onChange={(e) => setRateText(e.target.value)} placeholder="non impostata" />
        </label>
        <label>
          al
          <select
            name="labor_unit"
            value={unit}
            onChange={(e) => {
              setUnit(toLaborUnit(e.target.value));
              setRateText("");
            }}
          >
            <option value="hour">ora</option>
            <option value="day">giorno</option>
          </select>
        </label>
      </div>
      <label>
        Arrotonda i prezzi calcolati
        <select name="price_rounding" defaultValue={settings.rounding}>
          {(Object.keys(ROUNDING_LABELS) as Rounding[]).map((r) => (
            <option key={r} value={r}>
              {ROUNDING_LABELS[r]}
            </option>
          ))}
        </select>
      </label>
      <span className="muted">
        Il ricarico si applica alle voci con prezzo d&apos;acquisto e senza un prezzo scritto; la tariffa alle voci a {per === "ora" ? "ore" : "giornate"}. Il cliente vede solo il prezzo finale.
      </span>
      <strong>Impostazioni</strong>
      <label>
        Raggruppa le voci
        <select name="group_mode" defaultValue={settings.groupMode}>
          <option value="none">Nessun raggruppamento</option>
          <option value="room" disabled={!hasRooms && settings.groupMode !== "room"}>
            Per stanza o gruppo{!hasRooms ? " (nessuna voce ne ha uno)" : ""}
          </option>
        </select>
      </label>
      <div className="row">
        <label>
          IVA
          <select name="vat_rate" defaultValue={settings.vatRate}>
            {VAT_RATES.map((r) => (
              <option key={r} value={r}>
                {VAT_LABELS[r]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Sconto (€, prima dell&apos;IVA)
        <input name="discount" inputMode="decimal" defaultValue={settings.discount ?? ""} placeholder="nessuno" />
      </label>
      <span className="muted">I prezzi delle voci sono IVA esclusa.</span>
      <label>
        Compreso nel prezzo
        <textarea name="included_notes" rows={2} defaultValue={settings.includedNotes ?? ""} placeholder="es. smaltimento dei materiali, pulizia finale" />
      </label>
      <label>
        Non compreso
        <textarea name="excluded_notes" rows={2} defaultValue={settings.excludedNotes ?? ""} placeholder="es. opere murarie, pratiche comunali" />
      </label>
      <label>
        Condizioni
        <textarea name="conditions" rows={3} defaultValue={settings.conditions ?? ""} placeholder="es. 30% all'accettazione, saldo a fine lavori. Validità 30 giorni." />
      </label>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "muted" : "error"}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={busy}>
        Salva
      </button>
      <button
        type="button"
        className="secondary"
        disabled={busy}
        onClick={(e) => void saveDefaults(e.currentTarget.form)}
        title={isDefault ? "Sono già i tuoi predefiniti" : undefined}
      >
        Usa IVA e condizioni per i prossimi preventivi
      </button>
    </form>
  );
}
