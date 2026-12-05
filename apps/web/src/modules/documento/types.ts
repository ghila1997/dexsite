export const ZONES = ["context", "items", "tasks"] as const;
export type Zone = (typeof ZONES)[number];

export const ZONE_LABELS: Record<Zone, string> = {
  context: "Contesto",
  items: "Voci di preventivo",
  tasks: "Attività",
};

export type Visibility = "pdf" | "internal";

/** Una riga del documento vivo. */
export type DocItem = {
  id: string;
  zone: Zone;
  title: string;
  detail: string | null;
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
  laborHours: number | null;
  /** Prezzo detto a voce: solo un suggerimento. */
  spokenPrice: number | null;
};
