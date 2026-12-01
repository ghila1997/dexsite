import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cantiere",
    short_name: "Cantiere",
    description: "Dal sopralluogo al preventivo, parlando.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#f97316",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }],
  };
}
