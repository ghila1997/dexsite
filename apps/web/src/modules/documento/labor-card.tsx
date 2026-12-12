"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import type { Database } from "@/lib/supabase/database.types";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { quantityLabel } from "@/modules/listino/units";
import { formatEuro, parseDecimal } from "@/modules/prezzi/format";
import {
  generalLaborSum,
  hoursFromPrice,
  isManualTotal,
  laborAddedSince,
  laborLine,
  toHours,
  totalWithAdded,
  type LaborRow,
  type LaborTotal,
} from "@/modules/prezzi/labor";
import type { PricingContext } from "@/modules/prezzi/pricing";
import type { DocItem } from "./types";

type Mode = "auto" | "ore" | "giornate" | "euro";
type InspectionUpdate = Pick<
  Database["public"]["Tables"]["inspections"]["Update"],
  "labor_total_qty" | "labor_total_unit" | "labor_total_price" | "labor_seen_hours"
>;

/** "11 ore"; "nessun tempo" se zero. */
export function hoursText(hours: number): string {
  return hours > 0 ? (quantityLabel(hours, "ore") ?? "") : "nessun tempo";
}

/** Il totale scritto in tempo: "2 giornate (16 ore)", "6 ore". */
function totalText(qty: number, unit: string | null): string {
  return unit === "giornate" ? `${quantityLabel(qty, "giornate")} (${quantityLabel(toHours(qty, unit), "ore")})` : (quantityLabel(qty, "ore") ?? "");
}

const showNum = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

/**
 * La riga "Manodopera" in fondo ai Lavori: la somma dei tempi delle voci, oppure il totale scritto dall'artigiano
 * (in ore, giornate o euro). Un tocco apre il pannello per scegliere; se un vocale ha aggiunto ore dopo il totale
 * scritto, la riga lo dice e chiede se aggiungerle (l'app non le aggiunge da sola).
 */
export function LaborCard({
  inspectionId,
  items,
  total,
  pricing,
  number,
  locked,
  onSaved,
}: {
  inspectionId: string;
  items: DocItem[];
  total: LaborTotal;
  pricing: PricingContext;
  number?: number;
  locked: boolean;
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Solo le voci che vanno nel preventivo portano il loro tempo.
  const rows: LaborRow[] = items.filter((i) => i.zone === "items" && i.visibility === "pdf" && !i.excluded);
  const sum = generalLaborSum(rows);
  const manual = isManualTotal(total);
  const line = laborLine(rows, total, pricing);
  const added = laborAddedSince(rows, total);
  const amount = line?.amount ?? null;
  const missingRate = line !== null && line.amount === null;

  // Niente da mostrare: nessun tempo da nessuna parte e nessun totale scritto.
  if (!manual && sum === 0) return null;

  const what = manual
    ? total.price !== null
      ? `Scritta da te · ${formatEuro(total.price)}${hoursFromPrice(total.price, pricing.hourlyRate) !== null ? ` ≈ ${quantityLabel(hoursFromPrice(total.price, pricing.hourlyRate), "ore")}` : ""}`
      : `Scritta da te · ${totalText(total.qty!, total.unit)}`
    : `Somma delle voci · ${hoursText(sum)}${pricing.hourlyRate !== null ? ` × ${formatEuro(pricing.hourlyRate)}` : ""}`;

  async function save(patch: InspectionUpdate) {
    setError(null);
    const { error: err } = await createClient().from("inspections").update(patch).eq("id", inspectionId);
    if (err) {
      setError("Impossibile salvare la manodopera. Riprova.");
      return false;
    }
    onSaved();
    return true;
  }

  const seen = { labor_seen_hours: sum };

  async function addNew() {
    if (!added) return;
    const next = totalWithAdded(total, added, pricing);
    if (!next) return;
    await save({ labor_total_qty: next.qty, labor_total_unit: next.unit, labor_total_price: next.price, ...seen });
  }

  const nextTotal = added ? totalWithAdded(total, added, pricing) : null;

  return (
    <div className="tile group labor-card">
      <ul className="rows">
        <li className="row-item">
          <div className="row-line">
            <button type="button" className="row-open" disabled={locked} onClick={() => setOpen(true)} aria-haspopup="dialog">
              <span className={number ? "row-num num" : "row-num none"} aria-label={number ? `Riga ${number}` : "Non nel preventivo"}>
                {number ?? "–"}
              </span>
              <span className="row-text">
                <span className="row-title">Manodopera</span>
                <span className="row-sub">{what}</span>
              </span>
              <span className="row-amount num">{amount !== null ? formatEuro(amount) : <span className="warn-text">senza prezzo</span>}</span>
            </button>
          </div>
          {missingRate && (
            <div className="chips">
              <span className="chip warn">manca la tariffa (Impostazioni › Tariffe e ricarichi)</span>
            </div>
          )}
          {added && !locked && (
            <div className="guess" role="status">
              <span>
                <strong>Un vocale ha aggiunto {hoursText(added)}.</strong> La manodopera è ferma a quella che hai scritto tu.
              </span>
              <span className="guess-btns">
                {nextTotal && (
                  <button type="button" className="btn small" onClick={() => void addNew()}>
                    Aggiungi:{" "}
                    {nextTotal.price !== null ? formatEuro(nextTotal.price) : quantityLabel(nextTotal.qty, "ore")}
                  </button>
                )}
                {!nextTotal && (
                  <button type="button" className="btn small" onClick={() => setOpen(true)}>
                    Scrivi il nuovo totale
                  </button>
                )}
                <button type="button" className="btn small ghost" onClick={() => void save(seen)}>
                  Lascia {total.price !== null ? formatEuro(total.price) : totalText(total.qty!, total.unit)}
                </button>
              </span>
            </div>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </li>
      </ul>
      {open && (
        <LaborSheet
          total={total}
          sum={sum}
          pricing={pricing}
          onClose={() => setOpen(false)}
          onSave={async (patch) => {
            if (await save({ ...patch, ...seen })) setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function LaborSheet({
  total,
  sum,
  pricing,
  onClose,
  onSave,
}: {
  total: LaborTotal;
  sum: number;
  pricing: PricingContext;
  onClose: () => void;
  onSave: (patch: { labor_total_qty: number | null; labor_total_unit: string | null; labor_total_price: number | null }) => Promise<void>;
}) {
  const startMode: Mode = !isManualTotal(total) ? "auto" : total.price !== null ? "euro" : total.unit === "giornate" ? "giornate" : "ore";
  const [mode, setMode] = useState<Mode>(startMode);
  // Il numero parte dal totale scritto, o dalla somma delle voci nella stessa unita'.
  const startValue = (m: Mode) =>
    m === startMode && isManualTotal(total)
      ? showNum(total.price ?? total.qty)
      : m === "ore"
        ? showNum(sum || null)
        : "";
  const [value, setValue] = useState(startValue(startMode));
  const [error, setError] = useState<string | null>(null);
  const n = parseDecimal(value);
  const rate = pricing.hourlyRate;
  const hours = n ? toHours(n, mode) : null;
  const preview =
    mode === "auto"
      ? `La somma dei tempi delle voci: ${hoursText(sum)}.`
      : n === undefined
        ? "Scrivi solo numeri (es. 6 o 300)."
        : n === null
          ? "Scrivi il totale."
          : mode === "euro"
            ? hoursFromPrice(n, pricing.hourlyRate) !== null
              ? `≈ ${quantityLabel(hoursFromPrice(n, pricing.hourlyRate), "ore")} con la tua tariffa (servono per il margine).`
              : "Imposta la tariffa a ora per sapere quante ore sono (servono per il margine)."
            : rate === null
              ? "Tariffa a ora non impostata (Impostazioni › Tariffe e ricarichi)."
              : `${mode === "giornate" ? `${quantityLabel(n, "giornate")} = ` : ""}${quantityLabel(hours!, "ore")} × ${formatEuro(rate)} = ${formatEuro(hours! * rate)}`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (mode === "auto") return onSave({ labor_total_qty: null, labor_total_unit: null, labor_total_price: null });
    if (n === undefined || n === null) return setError("Scrivi il totale (es. 6 o 300).");
    if (mode === "euro") return onSave({ labor_total_qty: null, labor_total_unit: null, labor_total_price: n });
    return onSave({ labor_total_qty: n, labor_total_unit: mode, labor_total_price: null });
  }

  return (
    <Sheet title="Manodopera" onClose={onClose}>
      <strong className="sheet-title">Manodopera</strong>
      <form className="form" onSubmit={submit} noValidate>
        <p className="muted">
          Dalle voci: <b>{hoursText(sum)}</b>. Una giornata conta 8 ore. Le voci con «Fornitura e posa» hanno il tempo nel loro prezzo e qui non contano.
        </p>
        <div className="seg" role="group" aria-label="Come si calcola">
          {(
            [
              ["auto", "Somma delle voci"],
              ["ore", "Ore"],
              ["giornate", "Giornate"],
              ["euro", "Euro"],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => {
                setMode(m);
                setValue(startValue(m));
                setError(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {mode !== "auto" && (
          <label>
            {mode === "euro" ? "Totale manodopera €" : mode === "ore" ? "Ore in tutto" : "Giornate in tutto"}
            <input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder={mode === "euro" ? "es. 300" : "es. 6"} />
          </label>
        )}
        <p className={n === undefined && mode !== "auto" ? "conto missing num" : "conto num"}>{preview}</p>
        {mode !== "auto" && <p className="muted small-note">Il totale comprende già i tempi delle voci: non si somma a loro.</p>}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="sheet-foot">
          <span />
          <button type="submit" className="btn">
            <Icon name="check" size={16} /> Salva
          </button>
        </div>
      </form>
    </Sheet>
  );
}
