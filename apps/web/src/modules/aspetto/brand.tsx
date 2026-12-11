import { BRAND_COLORS } from "./theme";

/**
 * Il marchio Dexsite: una "d" fatta dal pallino menta (il tasto Registra) e da un'asta dritta, su una piastrella
 * grafite. La piastrella c'e' sempre, cosi' il segno si legge uguale su ogni fondo, anche quello chiaro.
 * Disegno su una griglia 64x64. Il pallino e' alto quanto le minuscole e tocca l'asta al pelo, senza entrarci:
 * le stesse misure valgono per le icone dell'app (icon.tsx, apple-icon.tsx) e per la d della scritta.
 */
export const MARK = {
  grid: 64,
  bar: { x: 43, y: 12, w: 7, h: 40 },
  dot: { cx: 28.5, cy: 37.5, r: 14.5 },
} as const;

/** `decorative`: accanto c'e' gia' la scritta col nome, il lettore di schermo non lo ripete. */
export function BrandMark({ size = 56, className, decorative }: { size?: number; className?: string; decorative?: boolean }) {
  const { bar, dot } = MARK;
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
  const k = px / MARK.grid;
  const { bar, dot } = MARK;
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
export const WORD_D_RING = 3.5;

/**
 * La "d" della scritta: il segno del marchio senza piastrella, con il filo attorno al pallino che si salda all'asta.
 * Il filo sta fuori dal pallino (sporge di mezzo spessore, anche un filo sotto la linea di base, come ogni lettera tonda).
 */
function BrandD() {
  const { bar, dot } = MARK;
  const half = WORD_D_RING / 2;
  const x0 = dot.cx - dot.r - half;
  const y0 = bar.y;
  const w = bar.x + bar.w - x0;
  const h = bar.h;
  return (
    <svg className="wordmark-d" viewBox={`${x0} ${y0} ${w} ${h}`} style={{ aspectRatio: `${w} / ${h}` }}>
      <rect x={bar.x} y={bar.y} width={bar.w} height={bar.h} rx={bar.w / 2} fill="currentColor" />
      <circle cx={dot.cx} cy={dot.cy} r={dot.r} fill={BRAND_COLORS.mint} stroke="currentColor" strokeWidth={WORD_D_RING} />
    </svg>
  );
}
