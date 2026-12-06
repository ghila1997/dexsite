import type { MetadataRoute } from "next";
import { DEFAULT_THEME } from "@/modules/aspetto/theme";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cantiere",
    short_name: "Cantiere",
    description: "Dal sopralluogo al preventivo, parlando.",
    start_url: "/",
    display: "standalone",
    background_color: DEFAULT_THEME.vars.bg,
    theme_color: DEFAULT_THEME.themeColor,
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }],
  };
}
