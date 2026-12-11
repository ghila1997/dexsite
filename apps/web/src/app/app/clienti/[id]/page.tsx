import { Suspense } from "react";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { ClientScreen } from "@/modules/clients/client-screen";

export const metadata = { title: "Cliente · Dexsite" };

/** Guscio fisso; la scheda la disegna il telefono con i dati in memoria (ClientScreen). */
export default function ClientPage() {
  return (
    <main className="page">
      <Suspense fallback={null}>
        <ClientScreen />
      </Suspense>
      <BottomNav active="clienti" />
    </main>
  );
}
