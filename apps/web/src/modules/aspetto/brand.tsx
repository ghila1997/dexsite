import { BRAND_COLORS } from "./theme";

/**
 * Il marchio Dexsite: una "d" fatta dal pallino menta (il tasto Registra) e da un'asta dritta, su una piastrella
 * grafite. La piastrella c'e' sempre, cosi' il segno si legge uguale su ogni fondo, anche quello chiaro.
 * Disegno su una griglia 64x64. Due misure:
 * - MARK, la d della scritta: pallino alto quanto le minuscole, tocca l'asta al pelo, senza entrarci;
 * - ICON_MARK, il marchio da solo (icone dell'app, icon.tsx, apple-icon.tsx, stati vuoti, attesa): pallino piu'
 *   piccolo e staccato dall'asta, il disegno originale del marchio.
 */
export const MARK = {
  grid: 64,
  bar: { x: 43, y: 12, w: 7, h: 40 },
  dot: { cx: 28.5, cy: 37.5, r: 14.5 },
} as const;

export const ICON_MARK = {
  grid: 64,
  bar: { x: 40, y: 12, w: 7, h: 40 },
  dot: { cx: 27, cy: 41, r: 11 },
} as const;

/** `decorative`: accanto c'e' gia' la scritta col nome, il lettore di schermo non lo ripete. */
export function BrandMark({ size = 56, className, decorative }: { size?: number; className?: string; decorative?: boolean }) {
  const { bar, dot } = ICON_MARK;
  const label = decorative ? { "aria-hidden": true } : { role: "img", "aria-label": "Dexsite" };
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" {...label}>
      <rect width="64" height="64" rx="16" fill={BRAND_COLORS.graphite} />
      <rect x={bar.x} y={bar.y} width={bar.w} height={bar.h} rx={bar.w / 2} fill={BRAND_COLORS.chalk} />
      <circle cx={dot.cx} cy={dot.cy} r={dot.r} fill={BRAND_COLORS.mint} />
    </svg>
  );
}

/**
 * La scritta "dexsite", minuscola, con il marchio dentro: la "d" iniziale e' il segno del logo
 * (pallino menta + asta) con in piu' un filo del colore dell'asta attorno al pallino, che li lega in un pezzo solo
 * (senza, in mezzo alle lettere si leggeva ".lexsite"); il puntino della i e' lo stesso pallino. Logo e nome non vanno mai separati:
 * il marchio da solo (BrandMark) resta solo dove il nome non c'e' (icone, stati vuoti, attesa).
 * Il colore delle lettere e dell'asta segue il testo della pagina; i pallini restano menta.
 */
export function BrandWordmark({ className }: { className?: string }) {
  return (
    <span className={["wordmark", className].filter(Boolean).join(" ")}>
      <span className="sr-only">Dexsite</span>
      <span aria-hidden="true">
        <BrandD />
        exs
        <span className="wordmark-i">
          ı<span className="wordmark-dot" style={{ background: BRAND_COLORS.mint }} />
        </span>
        te
      </span>
    </span>
  );
}

/**
 * Il marchio per le icone dell'app (generate con ImageResponse, che capisce solo div con flex e posizioni):
 * piastrella grafite a tutto campo, gli angoli li arrotonda il telefono.
 */
export function BrandIconImage({ px }: { px: number }) {
  const k = px / ICON_MARK.grid;
  const { bar, dot } = ICON_MARK;
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: BRAND_COLORS.graphite }}>
      <div
        style={{
          position: "absolute",
          left: bar.x * k,
          top: bar.y * k,
          width: bar.w * k,
          height: bar.h * k,
          borderRadius: (bar.w * k) / 2,
          background: BRAND_COLORS.chalk,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: (dot.cx - dot.r) * k,
          top: (dot.cy - dot.r) * k,
          width: dot.r * 2 * k,
          height: dot.r * 2 * k,
          borderRadius: dot.r * k,
          background: BRAND_COLORS.mint,
        }}
      />
    </div>
  );
}

/** Spessore del filo attorno al pallino nella d della scritta, sulla griglia di MARK. Solo nella scritta: il marchio da solo non lo ha. */
export const WORD_D_RING = 1.5;

/** Riquadro della d della scritta sulla griglia di MARK: dal bordo del filo a sinistra fino all'asta. */
function wordDBox() {
  const { bar, dot } = MARK;
  const x0 = dot.cx - dot.r - WORD_D_RING / 2;
  return { x0, y0: bar.y, w: bar.x + bar.w - x0, h: bar.h };
}

/**
 * La scritta "dexsite" per le immagini generate con ImageResponse (anteprima del sito): stesse proporzioni di
 * BrandWordmark e del suo CSS (.wordmark in globals.css), in pixel perche' li' non ci sono em ne' classi.
 * Serve il carattere Plus Jakarta Sans 800 registrato nell'ImageResponse. `color`: lettere e asta; i pallini restano menta.
 */
export function BrandWordmarkImage({ size, color }: { size: number; color: string }) {
  const { bar, dot } = MARK;
  const box = wordDBox();
  const dH = size * 0.74;
  const dW = (dH * box.w) / box.h;
  const iDot = size * 0.2;
  return (
    <div style={{ display: "flex", alignItems: "flex-end", color, fontSize: size, fontWeight: 800, letterSpacing: size * -0.045, lineHeight: 1 }}>
      <svg
        width={dW}
        height={dH}
        viewBox={`${box.x0} ${box.y0} ${box.w} ${box.h}`}
        style={{ marginRight: size * 0.035, marginBottom: size * BASELINE_GAP }}
      >
        <rect x={bar.x} y={bar.y} width={bar.w} height={bar.h} rx={bar.w / 2} fill={color} />
        <circle cx={dot.cx} cy={dot.cy} r={dot.r} fill={BRAND_COLORS.mint} stroke={color} strokeWidth={WORD_D_RING} />
      </svg>
      <span>exs</span>
      <div style={{ display: "flex", position: "relative" }}>
        <span>ı</span>
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: size * 0.1,
            width: iDot,
            height: iDot,
            marginLeft: -iDot / 2 - (size * -0.045) / 2,
            borderRadius: iDot / 2,
            background: BRAND_COLORS.mint,
          }}
        />
      </div>
      <span>te</span>
    </div>
  );
}

/** Distanza tra il fondo della riga (line-height 1) e la linea di base, in em, per Plus Jakarta Sans. */
const BASELINE_GAP = 0.085;

/**
 * La "d" della scritta: il segno del marchio senza piastrella, con il filo attorno al pallino che si salda all'asta.
 * Il filo sta fuori dal pallino (sporge di mezzo spessore, anche un filo sotto la linea di base, come ogni lettera tonda).
 */
function BrandD() {
  const { bar, dot } = MARK;
  const { x0, y0, w, h } = wordDBox();
  return (
    <svg className="wordmark-d" viewBox={`${x0} ${y0} ${w} ${h}`} style={{ aspectRatio: `${w} / ${h}` }}>
      <rect x={bar.x} y={bar.y} width={bar.w} height={bar.h} rx={bar.w / 2} fill="currentColor" />
      <circle cx={dot.cx} cy={dot.cy} r={dot.r} fill={BRAND_COLORS.mint} stroke="currentColor" strokeWidth={WORD_D_RING} />
    </svg>
  );
}
