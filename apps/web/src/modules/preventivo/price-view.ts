import { ALL_KEY } from "./build";
import type { GroupMode, GroupSettings, QuoteSettings } from "./types";

/**
 * Come il cliente vede i prezzi: una scelta sola al posto di "raggruppa" + "solo il totale".
 * Si salva nei campi che c'erano gia' (group_mode, group_settings): nessun dato nuovo.
 */
export type PriceView = "items" | "room" | "kind" | "total";

export const PRICE_VIEW_LABELS: Record<PriceView, string> = {
  items: "Dettagliato",
  room: "Per ambiente",
  kind: "Per categoria",
  total: "Solo totale",
};

export function priceView(s: Pick<QuoteSettings, "groupMode" | "groupSettings">): PriceView {
  if (s.groupMode === "room") return "room";
  if (s.groupMode === "kind") return "kind";
  return s.groupSettings[ALL_KEY]?.totalOnly ? "total" : "items";
}

/**
 * I campi da salvare. `groups` = i gruppi della vista scelta (stanze o tipi) con "solo il totale" o no.
 * Le impostazioni dei gruppi restano anche passando a un'altra vista, cosi' tornando indietro si ritrovano
 * (le chiavi dei tipi hanno il prefisso "tipo:" e non si confondono con le stanze).
 */
export function priceViewPatch(
  view: PriceView,
  current: GroupSettings,
  groups: { key: string; totalOnly: boolean }[],
): { group_mode: GroupMode; group_settings: GroupSettings } {
  const next: GroupSettings = { ...current, [ALL_KEY]: { totalOnly: view === "total" } };
  if (view === "room" || view === "kind") for (const g of groups) next[g.key] = { totalOnly: g.totalOnly };
  return { group_mode: view === "room" || view === "kind" ? view : "none", group_settings: next };
}
