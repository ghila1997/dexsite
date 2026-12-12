export const ZONES = ["context", "items", "tasks"] as const;
export type Zone = (typeof ZONES)[number];

export const ZONE_LABELS: Record<Zone, string> = {
  context: "Contesto",
  items: "Lavori",
  tasks: "Attività",
};

import type { ItemKind } from "@/modules/listino/kind";

export type Visibility = "pdf" | "internal";

/** Una riga del documento vivo. */
export type DocItem = {
  id: string;
  zone: Zone;
  title: string;
  /** Solo attivita': giorno (AAAA-MM-GG) e ora facoltativi, scelti dalla pagina Attivita'. */
  dueDate?: string | null;
  dueTime?: string | null;
  /** Le parole dette, quando il titolo e' diverso (righe di prima: l'AI metteva come titolo il nome del listino). */
  spokenTitle: string | null;
  /** Tipo di voce (per le righe di Attivita' e Note non conta). */
  kind: ItemKind;
  detail: string | null;
  /** Materiale che sta dentro il prezzo di questa voce ("pittura lavabile bianca"): si vede nella scheda e nel PDF. */
  includedMaterial: string | null;
  /** "Con materiale": la manodopera comprende anche il materiale ("Lavoro + materiale"). */
  materialIncluded: boolean;
  room: string | null;
  quantity: number | null;
  unit: string | null;
  visibility: Visibility;
  excluded: boolean;
  /** Modificata, spostata o riordinata a mano: l'AI non la sovrascrive. */
  touched: boolean;
  done: boolean;
  blocksPrice: boolean;
  linkedItemId: string | null;
  sortOrder: number;
  /** Voce di listino da cui sono stati copiati i valori (se abbinata). */
  catalogItemId: string | null;
  /** Abbinamento incerto proposto dall'AI, da confermare. */
  catalogGuessId: string | null;
  unitPrice: number | null;
  materialCost: number | null;
  /** Prezzo detto a voce: solo un suggerimento. */
  spokenPrice: number | null;
  /** Tempo di lavoro della voce: null = non detto, 0 = nessuna manodopera (sola fornitura). Vedi `prezzi/labor.ts`. */
  laborQty?: number | null;
  /** "ore" o "giornate". */
  laborUnit?: string | null;
  /** "Fornitura e posa": il tempo e' pagato nel prezzo della voce, non nella manodopera generale. */
  laborIncluded?: boolean;
  /** Tariffa a ora della posa inclusa nella riga; null = quella delle impostazioni. */
  laborRate?: number | null;
};
