import { ImageResponse } from "next/og";
import { DEFAULT_THEME } from "@/modules/aspetto/theme";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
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
          fontSize: 320,
          fontWeight: 700,
        }}
      >
        C
      </div>
    ),
    size,
  );
}
