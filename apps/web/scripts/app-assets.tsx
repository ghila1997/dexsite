/**
 * Immagini di partenza per l'icona e la schermata iniziale dell'app degli store (tappa 9b), dallo stesso marchio di
 * icon.tsx. Scrive in apps/mobile/assets; poi `npm run assets` in apps/mobile genera tutte le misure.
 * Uso, da apps/web: npx tsx --tsconfig scripts/tsconfig.assets.json scripts/app-assets.tsx
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import * as React from "react";
import { BrandIconImage, ICON_MARK as MARK } from "../src/modules/aspetto/brand";
import { BRAND_COLORS } from "../src/modules/aspetto/theme";

const out = path.resolve(process.cwd(), "../mobile/assets");
mkdirSync(out, { recursive: true });
  // brand.tsx e' compilato col JSX classico fuori da Next: gli serve React globale.
(globalThis as { React?: typeof React }).React = React;

/** Solo il segno (asta + pallino), senza piastrella, largo `px` dentro una tela `canvas` trasparente o colorata. */
function Mark({ canvas, px, bg }: { canvas: number; px: number; bg?: string }) {
  const k = px / MARK.grid;
  const o = (canvas - px) / 2;
  const { bar, dot } = MARK;
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: bg ?? "transparent" }}>
      <div
        style={{
          position: "absolute",
          left: o + bar.x * k,
          top: o + bar.y * k,
          width: bar.w * k,
          height: bar.h * k,
          borderRadius: (bar.w * k) / 2,
          background: BRAND_COLORS.chalk,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: o + (dot.cx - dot.r) * k,
          top: o + (dot.cy - dot.r) * k,
          width: dot.r * 2 * k,
          height: dot.r * 2 * k,
          borderRadius: dot.r * k,
          background: BRAND_COLORS.mint,
        }}
      />
    </div>
  );
}

async function save(name: string, el: React.ReactElement, size: number) {
  const res = new ImageResponse(el, { width: size, height: size });
  writeFileSync(path.join(out, name), Buffer.from(await res.arrayBuffer()));
  console.log("scritto", name);
}

async function main() {
  await save("icon-only.png", <BrandIconImage px={1024} />, 1024);
  // Android (icona adattiva): capacitor-assets mette il disegno nella parte visibile (66% centrale) e il telefono
  // ritaglia un cerchio o un quadrato; il segno sta comunque dentro il cerchio, alla stessa grandezza della piastrella.
  await save("icon-foreground.png", <Mark canvas={1024} px={1024} />, 1024);
  await save("icon-background.png", <div style={{ width: "100%", height: "100%", display: "flex", background: BRAND_COLORS.graphite }} />, 1024);
  // Schermata iniziale: il segno piccolo al centro sul grafite, come il marchio che il sito mostra all'apertura.
  await save("splash.png", <Mark canvas={2732} px={520} bg={BRAND_COLORS.graphite} />, 2732);
  await save("splash-dark.png", <Mark canvas={2732} px={520} bg={BRAND_COLORS.graphite} />, 2732);
}

void main();
