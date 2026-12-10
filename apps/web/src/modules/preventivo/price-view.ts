import { ALL_KEY, GROUPS_KEY } from "./build";
import type { GroupMode, GroupSettings, QuoteSettings } from "./types";

/**
 * Come il cliente vede il preventivo: due scelte indipendenti.
 * - Divisione delle righe: nessuna, per ambiente, per categoria.
 * - Prezzi: su ogni riga, totale di ogni gruppo (scegliendo quali gruppi), solo totale finale.
 * Si salva nei campi che c'erano gia' (group_mode, group_settings): "solo totale finale" e' ALL_KEY,
 * "totale di ogni gruppo" e' GROUPS_KEY (vale anche per i gruppi che arrivano dopo) con le eccezioni per gruppo.
 */
export type PriceLevel = "items" | "groups" | "total";

export const GROUP_LABELS: Record<GroupMode, string> = {
  none: "Nessuna",
  room: "Per ambiente",
  kind: "Per categoria",
};

export const PRICE_LABELS: Record<PriceLevel, string> = {
  items: "Su ogni riga",
  groups: "Per gruppo",
  total: "Solo il totale",
};

export const GROUP_HELP: Record<GroupMode, string> = {
  none: "Un solo elenco di righe.",
  room: "Le righe sotto il nome del loro ambiente.",
  kind: "Le righe divise in lavori, materiali e spese.",
};

export const PRICE_HELP: Record<PriceLevel, string> = {
  items: "Ogni riga con quantità, prezzo e importo.",
  groups: "Il totale di ogni gruppo accanto al suo nome; togli la spunta ai gruppi da mostrare senza prezzi sulle righe.",
  total: "Le righe senza prezzi e senza totali dei gruppi: solo il totale finale in fondo.",
};

/** Le chiavi dei gruppi della divisione scelta (quelle per categoria hanno il prefisso "tipo:"). */
function ofMode(mode: GroupMode, key: string): boolean {
  if (key === ALL_KEY || key === GROUPS_KEY) return false;
  return mode === "kind" ? key.startsWith("tipo:") : !key.startsWith("tipo:");
}

export function priceLevel(s: Pick<QuoteSettings, "groupMode" | "groupSettings">): PriceLevel {
  if (s.groupSettings[ALL_KEY]?.totalOnly) return "total";
  if (s.groupMode === "none") return "items";
  if (s.groupSettings[GROUPS_KEY]?.totalOnly) return "groups";
  const some = Object.entries(s.groupSettings).some(([k, v]) => ofMode(s.groupMode, k) && v.totalOnly);
  return some ? "groups" : "items";
}

/**
 * I campi da salvare. `groups` = i gruppi della divisione scelta, con "solo il totale" o no (conta con "groups").
 * Le impostazioni dell'altra divisione restano, cosi' tornando indietro si ritrovano.
 */
export function viewPatch(
  mode: GroupMode,
  level: PriceLevel,
  current: GroupSettings,
  groups: { key: string; totalOnly: boolean }[],
): { group_mode: GroupMode; group_settings: GroupSettings } {
  const lvl = mode === "none" && level === "groups" ? "items" : level;
  const next: GroupSettings = { ...current, [ALL_KEY]: { totalOnly: lvl === "total" } };
  if (mode !== "none") {
    if (lvl === "groups") {
      next[GROUPS_KEY] = { totalOnly: true };
      for (const g of groups) next[g.key] = { totalOnly: g.totalOnly };
    } else if (lvl === "items") {
      next[GROUPS_KEY] = { totalOnly: false };
      for (const k of Object.keys(next)) if (ofMode(mode, k)) next[k] = { totalOnly: false };
      for (const g of groups) next[g.key] = { totalOnly: false };
    }
  }
  return { group_mode: mode, group_settings: next };
}
