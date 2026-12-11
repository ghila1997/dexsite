import { Suspense } from "react";
import { TrialBannerLoader } from "@/modules/abbonamento/trial-banner";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { HomeScreen } from "@/modules/stato/home-screen";
import { NewInspectionFab } from "@/modules/stato/new-inspection-fab";

export const metadata = { title: "Dexsite" };

/** Guscio fisso; il contenuto lo disegna il telefono con i dati in memoria (HomeScreen). */
export default function AppPage() {
  return (
    <main className="page">
      <Suspense fallback={null}>
        <HomeScreen
          banner={
            <Suspense fallback={null}>
              <TrialBannerLoader />
            </Suspense>
          }
        />
      </Suspense>
      <div className="fab-space" aria-hidden="true" />
      <NewInspectionFab />
      <BottomNav active="home" />
    </main>
  );
}
