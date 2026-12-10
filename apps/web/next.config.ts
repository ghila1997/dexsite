import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Una schermata gia' vista resta in memoria 30 s: tornandoci compare subito, senza sagoma.
  // Le modifiche (router.refresh / revalidatePath) svuotano comunque questa memoria.
  experimental: { staleTimes: { dynamic: 30 } },
  // I caratteri del PDF si leggono dal disco: vanno portati nella funzione che lo genera.
  outputFileTracingIncludes: { "/api/quotes/*/pdf": ["./src/modules/invio/fonts/**"] },
  // Il preventivo vive nella scheda del sopralluogo: i vecchi link (e i segnalibri) portano li'.
  async redirects() {
    return [{ source: "/app/sopralluoghi/:id/preventivo", destination: "/app/sopralluoghi/:id", permanent: false }];
  },
};

export default nextConfig;
