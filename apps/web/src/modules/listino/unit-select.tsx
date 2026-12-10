"use client";

import { UNIT_SYMBOL, normalizeUnit, unitsFor, type Unit } from "./units";

type Props = {
  name?: string;
  /** L'unita' scelta; "" = a corpo. */
  value: string;
  onChange: (unit: Unit | "") => void;
  /** Il tipo di voce: il menu offre solo le sue unita' (`unitsFor`). null = una riga ancora senza tipo. */
  kind: "work" | "labor" | "material" | "expense" | null;
  /** Manodopera anche a ore e giornate (listino: nelle righe ci sono i tasti "A ore" e "A giornate"). */
  withTime?: boolean;
  "aria-label"?: string;
};

/** Il menu delle unita', solo sigle (m², m, m³, pz, kg, L): mai scritte a mano. "a corpo" = senza unita' (e senza quantita'). */
export function UnitSelect({ name, value, onChange, kind, withTime = false, ...rest }: Props) {
  const current = normalizeUnit(value) ?? "";
  const list = unitsFor(kind, withTime);
  // Un'unita' che il tipo non offre (tipo cambiato, o scritta dall'AI): resta, non sparisce in silenzio.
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
