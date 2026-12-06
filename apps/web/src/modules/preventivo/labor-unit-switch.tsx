"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { parseDecimal } from "@/modules/prezzi/format";
import { LABOR_UNIT_LABEL, LABOR_UNIT_PER, otherLaborUnit, type LaborUnit } from "@/modules/prezzi/pricing";

/**
 * La manodopera e' stata detta nell'altra unita' (es. "4 ore" in un lavoro a giornate).
 * Un tocco passa QUESTO preventivo all'altra unita', con la sua tariffa: il profilo non cambia.
 * La tariffa si chiede sempre: 250 €/giorno non diventa 250 €/ora.
 */
export function LaborUnitSwitch({ quoteId, current }: { quoteId: string; current: LaborUnit }) {
  const router = useRouter();
  const target = otherLaborUnit(current);
  const [rate, setRate] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = parseDecimal(rate);
    if (parsed === undefined || parsed === null) return setError("Scrivi la tariffa, es. 40.");
    const { error: err } = await createClient().from("quotes").update({ labor_unit: target, hourly_rate: parsed }).eq("id", quoteId);
    if (err) return setError("Non riesco a salvare. Riprova.");
    router.refresh();
  }

  return (
    <form className="inline-form" onSubmit={submit} noValidate>
      <input
        inputMode="decimal"
        value={rate}
        onChange={(e) => setRate(e.target.value)}
        placeholder={`€/${LABOR_UNIT_PER[target]}`}
        aria-label={`Tariffa a ${LABOR_UNIT_LABEL[target]} di questo lavoro`}
      />
      <button type="submit" className="secondary">
        Passa a {LABOR_UNIT_LABEL[target]}
      </button>
      {error && (
        <span role="alert" className="error">
          {error}
        </span>
      )}
    </form>
  );
}
