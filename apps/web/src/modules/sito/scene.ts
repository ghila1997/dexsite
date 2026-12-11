/**
 * La scena del telefono nella pagina di presentazione: un sopralluogo inventato, dal vocale al preventivo inviato.
 * Solo dati e tempi, cosi' i conti si controllano con un test e la grafica non contiene numeri scritti a mano.
 */

export const SCENE_CLIENT = { name: "Anna Bianchi", address: "Via Olona 13, Milano", title: "Bagno al secondo piano" };

export const SCENE_TRANSCRIPT =
  "Allora, bagno al secondo piano. Rasatura delle pareti, una ventina di metri quadri. Poi pittura lavabile bianca, due mani. C'è anche una crepa sul soffitto da stuccare. Ah, richiamo la signora per il colore.";

export type SceneRow = { title: string; detail: string; qty: number | null; unit: string | null; price: number };

export const SCENE_ROWS: SceneRow[] = [
  { title: "Rasatura pareti", detail: "Bagno", qty: 20, unit: "m²", price: 12 },
  { title: "Pittura lavabile bianca", detail: "Due mani", qty: 20, unit: "m²", price: 9.5 },
  { title: "Stuccatura crepa sul soffitto", detail: "A corpo", qty: null, unit: null, price: 80 },
];

export const SCENE_TASK = "Richiamare Anna Bianchi per il colore";

export const SCENE_VAT = 0.22;

export function rowAmount(r: SceneRow): number {
  return r.qty === null ? r.price : r.qty * r.price;
}

export function sceneTotals(rows: SceneRow[] = SCENE_ROWS) {
  const net = rows.reduce((s, r) => s + rowAmount(r), 0);
  const vat = Math.round(net * SCENE_VAT * 100) / 100;
  return { net, vat, total: Math.round((net + vat) * 100) / 100 };
}

export function euro(n: number): string {
  return n.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

/**
 * I momenti della scena, in millisecondi dall'inizio. Il giro dura `loop` e poi ricomincia.
 * `phase` e' il passo mostrato sotto il telefono: Parli, Controlli, Invii.
 */
export const TIMELINE = {
  recStart: 900,
  recEnd: 5600,
  thinking: 5600,
  rows: [6500, 7100, 7700],
  task: 8300,
  total: 8700,
  totalDuration: 900,
  pdf: 10400,
  send: 12000,
  tap: 12900,
  sent: 13300,
  loop: 16000,
  /** Quanto dura lo spegnimento a fine giro. */
  fade: 600,
} as const;

export type ScenePhase = 0 | 1 | 2;

export function phaseAt(t: number): ScenePhase {
  if (t < TIMELINE.thinking) return 0;
  if (t < TIMELINE.pdf) return 1;
  return 2;
}

/** Quante parole del vocale si vedono al tempo t (la trascrizione "arriva" mentre si parla). */
export function wordsAt(t: number, total: number): number {
  if (t <= TIMELINE.recStart) return 0;
  if (t >= TIMELINE.recEnd) return total;
  return Math.ceil(((t - TIMELINE.recStart) / (TIMELINE.recEnd - TIMELINE.recStart)) * total);
}

/** Il totale che sale: da 0 al valore vero, rallentando alla fine. */
export function countUp(t: number, value: number): number {
  const p = (t - TIMELINE.total) / TIMELINE.totalDuration;
  if (p <= 0) return 0;
  if (p >= 1) return value;
  const eased = 1 - (1 - p) ** 3;
  return Math.round(value * eased * 100) / 100;
}
