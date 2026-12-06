import { ImageResponse } from "next/og";
import { DEFAULT_THEME } from "@/modules/aspetto/theme";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: DEFAULT_THEME.vars.bg,
          color: DEFAULT_THEME.vars["acc-fill"],
          fontSize: 112,
          fontWeight: 700,
        }}
      >
        C
      </div>
    ),
    size,
  );
}
