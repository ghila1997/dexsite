/**
 * La scena del telefono nella pagina di presentazione: la scheda del sopralluogo dell'app, con dati inventati,
 * dal vocale al preventivo inviato. Qui solo dati e tempi: i conti si controllano con un test e le scritte
 * delle righe le fanno le stesse funzioni dell'app.
 */

import { kindText } from "@/modules/listino/kind";
import { perUnit, quantityLabel } from "@/modules/listino/units";
import { formatEuro } from "@/modules/prezzi/format";

export const SCENE_CLIENT = { name: "Anna Bianchi", address: "Via Olona 13, Milano", title: "Bagno al secondo piano" };

export const SCENE_TRANSCRIPT =
  "Allora, bagno al secondo piano. Rasatura delle pareti, una ventina di metri quadri. Poi pittura lavabile bianca, due mani. C'è anche una crepa sul soffitto da stuccare. Ah, richiamo la signora per il colore.";

export type SceneRow = {
  title: string;
  /** Unita' come le salva l'app ("mq"); null = a corpo. */
  unit: string | null;
  qty: number | null;
  price: number;
  /** Quanto costa all'artigiano (materiale e tempo): serve al margine. */
  cost: number;
  materialIncluded: boolean;
  room: string | null;
};

export const SCENE_ROWS: SceneRow[] = [
  { title: "Rasatura pareti", unit: "mq", qty: 20, price: 12, cost: 50, materialIncluded: true, room: "Bagno" },
  { title: "Pittura lavabile bianca", unit: "mq", qty: 20, price: 9.5, cost: 70, materialIncluded: true, room: "Bagno" },
  { title: "Stuccatura crepa sul soffitto", unit: null, qty: null, price: 80, cost: 20, materialIncluded: false, room: "Bagno" },
];

export const SCENE_TASK = "Richiamare Anna Bianchi per il colore";

export function rowAmount(r: SceneRow): number {
  return r.qty === null ? r.price : r.qty * r.price;
}

/** La riga sotto il titolo, come nella scheda: "Manodopera + materiale · 20 m² × 12,00 €/m² · Bagno". */
export function rowFacts(r: SceneRow): string {
  const facts = [kindText("work", r.materialIncluded)];
  const qty = quantityLabel(r.qty, r.unit);
  if (qty) facts.push(`${qty} × ${formatEuro(r.price)}${perUnit(r.unit)}`);
  if (r.room) facts.push(r.room);
  return facts.join(" · ");
}

/** Il riepilogo in cima alla scheda: imponibile, costi, margine. */
export function sceneTotals(rows: SceneRow[] = SCENE_ROWS) {
  const taxable = rows.reduce((s, r) => s + rowAmount(r), 0);
  const cost = rows.reduce((s, r) => s + r.cost, 0);
  return { taxable, cost, margin: taxable - cost, marginPct: (taxable - cost) / taxable };
}

/**
 * I momenti della scena, in millisecondi dall'inizio. Il giro dura `loop` e poi ricomincia.
 * Sono i passi veri dell'app: microfono, registrazione, elaborazione del vocale, righe, Invia, Condividi.
 */
export const TIMELINE = {
  tapMic: 1000,
  recStart: 1250,
  tapStop: 6000,
  recEnd: 6250,
  /** "Trascrizione in corso…", poi "Aggiornamento in corso…". */
  transcribing: 6250,
  extracting: 7300,
  rows: [8300, 8650, 9000],
  task: 9350,
  tapSend: 11000,
  sheet: 11250,
  pdfReady: 12100,
  tapShare: 13300,
  sent: 13550,
  loop: 17000,
  /** Quanto dura lo spegnimento a fine giro. */
  fade: 600,
} as const;

/** Il momento mostrato senza movimento (e prima che la scena parta): righe pronte, preventivo da inviare. */
export const STILL = TIMELINE.tapSend - 400;

/** Quanto dura il vocale nella scena; il timer lo mostra accelerato. */
export const SPOKEN_SECONDS = 38;

export type ScenePhase = 0 | 1 | 2;

/** Il passo sotto il telefono: Parli, Controlli, Invii. */
export function phaseAt(t: number): ScenePhase {
  if (t < TIMELINE.recEnd) return 0;
  if (t < TIMELINE.tapSend) return 1;
  return 2;
}

/** Quante parole del vocale sono state dette al tempo t (i sottotitoli sotto il telefono). */
export function wordsAt(t: number, total: number): number {
  if (t <= TIMELINE.recStart) return 0;
  if (t >= TIMELINE.tapStop) return total;
  return Math.ceil(((t - TIMELINE.recStart) / (TIMELINE.tapStop - TIMELINE.recStart)) * total);
}

/** I secondi sul timer della registrazione al tempo t. */
export function recSecondsAt(t: number): number {
  if (t <= TIMELINE.recStart) return 0;
  if (t >= TIMELINE.tapStop) return SPOKEN_SECONDS;
  return Math.floor(((t - TIMELINE.recStart) / (TIMELINE.tapStop - TIMELINE.recStart)) * SPOKEN_SECONDS);
}

/** Un numero che sale da 0 al valore vero in `duration` ms da `from`, rallentando alla fine. */
export function countUp(t: number, from: number, duration: number, value: number): number {
  const p = (t - from) / duration;
  if (p <= 0) return 0;
  if (p >= 1) return value;
  const eased = 1 - (1 - p) ** 3;
  return Math.round(value * eased * 100) / 100;
}

/** Il messaggio con cui la pagina dice al telefono (la pagina della scena, dentro) a che punto e'. */
export const SCENE_MESSAGE = "dexsite-scene";
