import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // I caratteri del PDF e dell'anteprima del sito si leggono dal disco: vanno portati nella funzione che li genera.
  outputFileTracingIncludes: {
    "/api/quotes/*/pdf": ["./src/modules/invio/fonts/**"],
    "/sito/opengraph-image": ["./src/modules/sito/fonts/**"],
  },
  // Il preventivo vive nella scheda del sopralluogo: i vecchi link (e i segnalibri) portano li'.
  async redirects() {
    return [{ source: "/app/sopralluoghi/:id/preventivo", destination: "/app/sopralluoghi/:id", permanent: false }];
  },
};

export default nextConfig;
