/** Calcoli puri dei gesti sulle righe (trascina e scorri), separati dal DOM per poterli provare. */

/** Pressione ferma prima che la riga si sollevi (ms). */
export const HOLD_MS = 450;
/** Movimento oltre il quale un tocco non e' piu' "fermo" (px). */
export const SLOP = 8;

export type Slot = { top: number; height: number };

/**
 * Dove finirebbe la riga trascinata: posizione nell'elenco senza la riga stessa (come `placeItem`).
 * `slots` sono le righe nell'ordine attuale (in coordinate di pagina), `dy` lo spostamento del dito.
 */
export function dropIndex(slots: Slot[], from: number, dy: number): number {
  const self = slots[from];
  if (!self) return 0;
  // Una vicina cede il posto quando il bordo della riga trascinata supera la sua meta'.
  const top = self.top + dy;
  const bottom = top + self.height;
  let to = 0;
  slots.forEach((s, i) => {
    const center = s.top + s.height / 2;
    if ((i < from && top > center) || (i > from && bottom > center)) to++;
  });
  return to;
}

/**
 * Di quanto si sposta ogni altra riga per fare posto: chi sta tra la posizione di partenza
 * e quella d'arrivo scorre di un posto (l'altezza della riga trascinata, divisori compresi).
 */
export function shiftOf(index: number, from: number, to: number, step: number): number {
  if (index === from) return 0;
  if (index > from && index <= to) return -step;
  if (index < from && index >= to) return step;
  return 0;
}

/** Altezza del posto della riga trascinata: fino all'inizio della successiva (o della precedente, se e' l'ultima). */
export function stepOf(slots: Slot[], from: number): number {
  const self = slots[from];
  if (!self) return 0;
  const next = slots[from + 1];
  if (next) return next.top - self.top;
  const prev = slots[from - 1];
  return prev ? self.top - prev.top - (prev.height - self.height) : self.height;
}

/** Uno scorrimento laterale va a segno se supera il 40% della riga (massimo 140 px) o con uno scatto veloce. */
export function swipeCommits(dx: number, width: number, velocity: number): boolean {
  const far = Math.abs(dx) >= Math.min(140, width * 0.4);
  const flick = Math.abs(velocity) > 0.6 && Math.abs(dx) > 50 && Math.sign(velocity) === Math.sign(dx);
  return far || flick;
}

/** Che gesto sta iniziando, dai primi pixel: scorrere la pagina, scorrere la riga o ancora niente. */
export function intentOf(dx: number, dy: number): "scroll" | "swipe" | null {
  if (Math.abs(dy) > SLOP && Math.abs(dy) >= Math.abs(dx)) return "scroll";
  if (Math.abs(dx) > SLOP + 2 && Math.abs(dx) > Math.abs(dy) * 1.2) return "swipe";
  return null;
}
