/** Dove aprire una scelta: sotto il pulsante se c'e' posto, altrimenti sopra. Margine 14px dai bordi. */
export type Rect = { top: number; bottom: number; left: number; width: number };
export type Place = { top?: number; bottom?: number; maxHeight: number; from: string };

const EDGE = 14;
const GAP = 8;

export function placePop(btn: Rect, vw: number, vh: number, want = 320): Place {
  const below = vh - btn.bottom - GAP - EDGE;
  const above = btn.top - GAP - EDGE;
  // Il riquadro e' largo quanto lo schermo meno i margini: l'origine X e' il centro del pulsante.
  const x = Math.round(Math.min(Math.max(btn.left + btn.width / 2 - EDGE, 0), vw - EDGE * 2));
  if (below >= Math.min(want, 200) || below >= above) {
    return { top: btn.bottom + GAP, maxHeight: Math.max(below, 120), from: `${x}px 0px` };
  }
  return { bottom: vh - btn.top + GAP, maxHeight: Math.max(above, 120), from: `${x}px 100%` };
}
