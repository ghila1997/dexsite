import { ImageResponse } from "next/og";
import { BrandIconImage } from "@/modules/aspetto/brand";
import { BRAND_COLORS } from "@/modules/aspetto/theme";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Dexsite: parli in cantiere, il preventivo è già scritto.";

/** Anteprima quando si condivide dexsite.it (WhatsApp, Telegram, social): marchio e frase. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: BRAND_COLORS.graphite,
          color: BRAND_COLORS.chalk,
        }}
      >
        <div style={{ width: 120, height: 120, display: "flex", borderRadius: 30, overflow: "hidden" }}>
          <BrandIconImage px={120} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 84, fontWeight: 800, lineHeight: 1, letterSpacing: -3 }}>
          <span>Parli in cantiere.</span>
          <span style={{ color: BRAND_COLORS.mint }}>Il preventivo è già scritto.</span>
        </div>
        <div style={{ display: "flex", fontSize: 34, opacity: 0.7 }}>dexsite.it</div>
      </div>
    ),
    size,
  );
}
