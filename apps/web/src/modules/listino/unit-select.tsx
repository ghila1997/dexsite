"use client";

import { MEASURE_UNITS, UNIT_NAME, UNITS, normalizeUnit, type Unit } from "./units";

type Props = {
  name?: string;
  /** L'unita' scelta; "" = a corpo. */
  value: string;
  onChange: (unit: Unit | "") => void;
  /** Anche ore e giornate (listino). Nelle righe la manodopera a tempo ha i suoi tasti. */
  withTime?: boolean;
  "aria-label"?: string;
};

/** Il menu delle unita': mai scritte a mano. "a corpo" = senza unita' (e senza quantita'). */
export function UnitSelect({ name, value, onChange, withTime = false, ...rest }: Props) {
  const current = normalizeUnit(value) ?? "";
  const list: readonly Unit[] = withTime ? UNITS : MEASURE_UNITS;
  // Una riga a ore aperta dove il menu non le offre: l'unita' resta, non sparisce in silenzio.
  const options = current && !list.includes(current) ? [...list, current] : list;
  return (
    <select name={name} value={current} onChange={(e) => onChange(e.target.value as Unit | "")} aria-label={rest["aria-label"]}>
      <option value="">a corpo</option>
      {options.map((u) => (
        <option key={u} value={u}>
          {u === UNIT_NAME[u] ? u : `${u} · ${UNIT_NAME[u]}`}
        </option>
      ))}
    </select>
  );
}
