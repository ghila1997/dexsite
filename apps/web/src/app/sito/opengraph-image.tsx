import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { BrandWordmarkImage } from "@/modules/aspetto/brand";
import { BRAND_COLORS, PDF_COLORS } from "@/modules/aspetto/theme";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Dexsite: parli in cantiere, il preventivo è già scritto.";

// Il carattere del marchio, nel progetto (licenza OFL, accanto).
const FONTS = path.join(process.cwd(), "src", "modules", "sito", "fonts");

/**
 * Anteprima quando si condivide dexsite.it (WhatsApp, Telegram, social): chiara come il PDF del preventivo,
 * con la scritta dexsite, il timbro "Pronto in PDF" e la frase del marchio (variante D, scelta il 2026-12-11).
 * Su WhatsApp titolo e descrizione compaiono gia' sotto l'immagine: qui conta riconoscere il marchio.
 */
/** Una riga della frase. Il punto di Plus Jakarta Sans ha margini larghi: con le lettere strette sembra staccato, lo si avvicina. */
function Line({ text, color }: { text: string; color?: string }) {
  return (
    <div style={{ display: "flex", color }}>
      <span>{text}</span>
      <span style={{ marginLeft: -6 }}>.</span>
    </div>
  );
}

export default async function OpengraphImage() {
  const [semibold, extrabold] = await Promise.all([
    readFile(path.join(FONTS, "plus-jakarta-sans-latin-600-normal.woff")),
    readFile(path.join(FONTS, "plus-jakarta-sans-latin-800-normal.woff")),
  ]);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: PDF_COLORS.tint,
          color: PDF_COLORS.ink,
          fontFamily: "Jakarta",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <BrandWordmarkImage size={150} color={PDF_COLORS.ink} />
          <div
            style={{
              display: "flex",
              marginTop: 30,
              padding: "12px 22px",
              border: `3px solid ${BRAND_COLORS.mintDark}`,
              borderRadius: 14,
              color: BRAND_COLORS.mintDark,
              fontSize: 24,
              fontWeight: 800,
              letterSpacing: 1.5,
              transform: "rotate(4deg)",
            }}
          >
            PRONTO IN PDF
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", height: 3, background: PDF_COLORS.ink, marginBottom: 30 }} />
          <div style={{ display: "flex", flexDirection: "column", fontSize: 66, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>
            <Line text="Parli in cantiere" />
            <Line text="Il preventivo è già scritto" color={BRAND_COLORS.mintDark} />
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 26, fontSize: 26, fontWeight: 600, color: PDF_COLORS.soft }}>
            <span>Per imbianchini e ristrutturatori</span>
            <span>dexsite.it</span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Jakarta", data: semibold, weight: 600, style: "normal" },
        { name: "Jakarta", data: extrabold, weight: 800, style: "normal" },
      ],
    },
  );
}
