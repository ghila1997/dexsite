"use client";

import { QUANTITY_UNITS, UNIT_SYMBOL, normalizeUnit, type Unit } from "./units";

type Props = {
  name?: string;
  /** L'unita' scelta; "" = a corpo. */
  value: string;
  onChange: (unit: Unit | "") => void;
  "aria-label"?: string;
};

/** Il menu delle unita', solo sigle (m², m, m³, pz, kg, L): mai scritte a mano. "a corpo" = senza unita' (e senza quantita'). */
export function UnitSelect({ name, value, onChange, ...rest }: Props) {
  const current = normalizeUnit(value) ?? "";
  const list = QUANTITY_UNITS;
  // Un'unita' fuori dal menu (righe di prima, o scritta dall'AI): resta, non sparisce in silenzio.
  const options = current && !list.includes(current) ? [...list, current] : list;
  return (
    <select name={name} value={current} onChange={(e) => onChange(e.target.value as Unit | "")} aria-label={rest["aria-label"]}>
      <option value="">a corpo</option>
      {options.map((u) => (
        <option key={u} value={u}>
          {UNIT_SYMBOL[u]}
        </option>
      ))}
    </select>
  );
}
