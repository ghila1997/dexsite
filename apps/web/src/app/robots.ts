import type { MetadataRoute } from "next";
import { SITE_URL } from "@/modules/sito/links";

/** Ai motori di ricerca: la pagina di presentazione e le pagine pubbliche, mai l'app. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/app/", "/api/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
