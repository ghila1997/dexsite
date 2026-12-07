import { ALL_KEY } from "./build";
import type { GroupSettings, QuoteSettings } from "./types";

/**
 * Come il cliente vede i prezzi: una scelta sola al posto di "raggruppa" + "solo il totale".
 * Si salva nei campi che c'erano gia' (group_mode, group_settings): nessun dato nuovo.
 */
export type PriceView = "items" | "room" | "total";

export const PRICE_VIEW_LABELS: Record<PriceView, string> = {
  items: "Voce per voce",
  room: "Per stanza",
  total: "Solo il totale",
};

export function priceView(s: Pick<QuoteSettings, "groupMode" | "groupSettings">): PriceView {
  if (s.groupMode === "room") return "room";
  return s.groupSettings[ALL_KEY]?.totalOnly ? "total" : "items";
}

/**
 * I campi da salvare. `hidden` = chiavi delle stanze di cui mostrare solo il totale.
 * Le impostazioni delle stanze restano anche passando a un'altra vista, cosi' tornando "Per stanza" si ritrovano.
 */
export function priceViewPatch(
  view: PriceView,
  current: GroupSettings,
  rooms: { key: string; totalOnly: boolean }[],
): { group_mode: "none" | "room"; group_settings: GroupSettings } {
  const next: GroupSettings = { ...current, [ALL_KEY]: { totalOnly: view === "total" } };
  if (view === "room") for (const r of rooms) next[r.key] = { totalOnly: r.totalOnly };
  return { group_mode: view === "room" ? "room" : "none", group_settings: next };
}
