import { Suspense } from "react";
import { TrialBannerLoader } from "@/modules/abbonamento/trial-banner";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { ProfileButton } from "@/modules/aspetto/profile-button";
import { CatalogScreen } from "@/modules/listino/catalog-screen";

export const metadata = { title: "Listino · Dexsite" };

/** Guscio fisso; il contenuto lo disegna il telefono con i dati in memoria (CatalogScreen). */
export default function ListinoPage() {
  return (
    <main className="page">
      <header className="page-head row">
        <h1>Listino</h1>
        <ProfileButton />
      </header>
      <Suspense fallback={null}>
        <TrialBannerLoader />
      </Suspense>
      <Suspense fallback={null}>
        <CatalogScreen />
      </Suspense>
      <BottomNav active="listino" />
    </main>
  );
}
