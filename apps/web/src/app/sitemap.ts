import type { MetadataRoute } from "next";
import { SITE_URL } from "@/modules/sito/links";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/privacy", "/condizioni", "/supporto"].map((p) => ({ url: `${SITE_URL}${p}` }));
}
