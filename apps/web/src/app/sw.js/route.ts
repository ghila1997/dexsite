import { serviceWorkerSource } from "@/modules/memoria/offline";

/** Service worker dell'apertura senza rete (modules/memoria/offline.ts). Sempre ricontrollato: niente cache. */
export function GET() {
  return new Response(serviceWorkerSource(), {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Service-Worker-Allowed": "/",
    },
  });
}