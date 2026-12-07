import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Il preventivo vive nella scheda del sopralluogo: i vecchi link (e i segnalibri) portano li'.
  async redirects() {
    return [{ source: "/app/sopralluoghi/:id/preventivo", destination: "/app/sopralluoghi/:id", permanent: false }];
  },
};

export default nextConfig;
