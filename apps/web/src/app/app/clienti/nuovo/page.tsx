import { Suspense } from "react";
import { BackButton } from "@/modules/aspetto/back-button";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { NewClientScreen } from "@/modules/clients/new-client-screen";

export const metadata = { title: "Nuovo cliente · Dexsite" };

/** Guscio fisso; il modulo lo disegna il telefono (NewClientScreen). */
export default function NewClientPage() {
  return (
    <main className="page">
      <header className="topbar">
        <BackButton fallback="/app/clienti" />
        <div className="ttl">Nuovo cliente</div>
        <span className="cb-space" />
      </header>
      <div className="tile">
        <Suspense fallback={null}>
          <NewClientScreen />
        </Suspense>
      </div>
      <BottomNav active="clienti" />
    </main>
  );
}
