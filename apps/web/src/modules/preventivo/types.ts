import type { LaborUnit, Rounding } from "@/modules/prezzi/pricing";

export const VAT_RATES = [22, 10, 4, 0] as const;
export type VatRate = (typeof VAT_RATES)[number];

export type GroupMode = "none" | "room" | "kind";

/** Impostazioni di un gruppo della vista scelta. Chiave: nome dell'ambiente normalizzato (o ALL_KEY). */
export type GroupSettings = Record<string, { totalOnly: boolean }>;

/** Impostazioni del preventivo di un sopralluogo (tabella `quotes`). */
export type QuoteSettings = {
  groupMode: GroupMode;
  vatRate: VatRate;
  /** Sconto in euro, prima dell'IVA. */
  discount: number | null;
  includedNotes: string | null;
  excludedNotes: string | null;
  conditions: string | null;
  groupSettings: GroupSettings;
  /** Ricarico materiali in %; null = materiale al costo. */
  markup: number | null;
  /** Tariffe al cliente di questo lavoro (copiate dal profilo alla nascita). */
  hourlyRate: number | null;
  dailyRate: number | null;
  rounding: Rounding;
};

export const DEFAULT_SETTINGS: QuoteSettings = {
  groupMode: "none",
  vatRate: 22,
  discount: null,
  includedNotes: null,
  excludedNotes: null,
  conditions: null,
  groupSettings: {},
  markup: null,
  hourlyRate: null,
  dailyRate: null,
  rounding: "cent",
};

/** Una riga come la vede il cliente. */
export type ClientLine = {
  id: string;
  title: string;
  detail: string | null;
  /**
   * Materiale compreso nel prezzo: il nome, o "" se non si e' detto quale. Senza materiale la chiave manca (non null): cosi' le copie
   * dei preventivi inviati prima restano uguali e non risultano "modificate dopo l'invio".
   */
  includedMaterial?: string;
  quantity: number | null;
  unit: string | null;
  unitPrice: number | null;
  /** Importo della riga (quantita' x prezzo); null se manca il prezzo. */
  amount: number | null;
  /** false nei gruppi "solo totale": la riga si elenca senza prezzo. */
  showPrice: boolean;
  /**
   * "Fornitura e posa in opera" (o "Manodopera compresa"): il tempo della voce e' nel suo prezzo. La chiave c'e' solo
   * se vale, come `includedMaterial`.
   */
  laborNote?: string;
  /** Riga "Manodopera" calcolata dall'app (non e' una riga del documento). */
  labor?: true;
};

/** Una nota per il cliente (riga Contesto con visibilita' "cliente"). */
export type ClientNote = { id: string; title: string; detail: string | null };

export type ClientGroup = {
  key: string;
  /** null senza raggruppamento. */
  label: string | null;
  totalOnly: boolean;
  /** Il totale del gruppo accanto al suo nome; no con "solo totale finale". */
  showTotal: boolean;
  lines: ClientLine[];
  /** Note dell'ambiente, sotto il titolo del gruppo. */
  notes: ClientNote[];
  total: number;
};

export type QuoteWarnings = {
  empty: boolean;
  unpriced: { id: string; title: string }[];
  /** Voci di manodopera senza ore o giornate: fuori dal totale. */
  missingQuantity: { id: string; title: string }[];
  /** Manodopera a ore (o a giornate) senza la tariffa di quell'unita'. */
  missingRate: { id: string; title: string; kind: LaborUnit }[];
  blockingTasks: { id: string; title: string; itemTitle: string }[];
  /** Voci interne con un prezzo: non compaiono e non entrano nel totale. */
  internalPriced: { id: string; title: string }[];
  discountTooHigh: boolean;
  /** Materiali (e manodopera "Con materiale") senza costo d'acquisto: bloccano l'invio. */
  missingPurchase: { id: string; title: string; material: boolean }[];
  /** Prezzo al cliente sotto il costo d'acquisto: blocca l'invio. */
  belowCost: { id: string; title: string }[];
  /** Voci senza tempo di lavoro con la manodopera generale automatica: forse dimenticato. */
  laborMissing?: { id: string; title: string }[];
  /** Nessun tempo da nessuna parte, ma ci sono voci che ne avrebbero bisogno. */
  noLabor?: boolean;
  /** Ore o giornate arrivate dalle voci dopo che la manodopera generale e' stata scritta a mano. */
  /** Ore arrivate dalle voci dopo il totale scritto a mano. */
  laborAdded?: number | null;
  /** "Fornitura e posa" senza tempo: la posa non e' nel prezzo. */
  includedNoTime?: { id: string; title: string }[];
};

/** Il preventivo come lo vedra' il cliente (usato anche dal PDF). */
export type ClientQuote = {
  /** Note sul lavoro ("Cosa abbiamo visto"): quelle generali e quelle di ambienti senza gruppo, col nome dell'ambiente davanti. */
  intro: ClientNote[];
  groups: ClientGroup[];
  /** Titoli delle voci escluse, da mostrare in "Non compreso". */
  notIncluded: string[];
  subtotal: number;
  discount: number;
  taxable: number;
  vatRate: VatRate;
  vat: number;
  total: number;
  warnings: QuoteWarnings;
  /** Ore di lavoro per il costo (margine) della manodopera calcolata; null se non si sanno. Solo per l'artigiano. */
  laborCostHours?: number | null;
};
