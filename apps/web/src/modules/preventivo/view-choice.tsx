"use client";

import { GROUP_HELP, GROUP_LABELS, PRICE_HELP, PRICE_LABELS, type PriceLevel } from "./price-view";
import type { GroupMode } from "./types";

type Props = {
  mode: GroupMode;
  level: PriceLevel;
  onMode: (m: GroupMode) => void;
  onLevel: (l: PriceLevel) => void;
  /** Nessuna riga ha un ambiente: "Per ambiente" non si sceglie (resta se e' gia' scelto). */
  noRooms?: boolean;
};

/** Le due scelte di come il cliente vede il preventivo: come dividere le righe e dove mettere i prezzi. */
export function ViewChoice({ mode, level, onMode, onLevel, noRooms = false }: Props) {
  return (
    <>
      <div className="stack-xs">
        <span className="field-label">Dividi le righe</span>
        <div className="tabs fill" role="group" aria-label="Dividi le righe">
          {(Object.keys(GROUP_LABELS) as GroupMode[]).map((m) => (
            <button
              key={m}
              type="button"
              className="tab"
              aria-pressed={mode === m}
              disabled={m === "room" && noRooms && mode !== "room"}
              onClick={() => {
                onMode(m);
                if (m === "none" && level === "groups") onLevel("items");
              }}
            >
              {GROUP_LABELS[m]}
            </button>
          ))}
        </div>
        <span className="small-note">
          {GROUP_HELP[mode]}
          {noRooms && mode !== "kind" && " Per dividere per ambiente, indica l'ambiente sulle righe."}
        </span>
      </div>
      <div className="stack-xs">
        <span className="field-label">Prezzi</span>
        <div className="tabs fill" role="group" aria-label="Prezzi">
          {(Object.keys(PRICE_LABELS) as PriceLevel[]).map((l) => (
            <button key={l} type="button" className="tab" aria-pressed={level === l} disabled={l === "groups" && mode === "none"} onClick={() => onLevel(l)}>
              {PRICE_LABELS[l]}
            </button>
          ))}
        </div>
        <span className="small-note">{PRICE_HELP[level]}</span>
      </div>
    </>
  );
}
