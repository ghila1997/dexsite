import { Suspense } from "react";
import { TrialBannerLoader } from "@/modules/abbonamento/trial-banner";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { ProfileButton } from "@/modules/aspetto/profile-button";
import { TasksScreen } from "@/modules/stato/tasks-screen";

export const metadata = { title: "Attività · Dexsite" };

/** Guscio fisso; il contenuto lo disegna il telefono con i dati in memoria (TasksScreen). */
export default function TasksPage() {
  return (
    <main className="page">
      <header className="page-head row">
        <h1>Attività</h1>
        <ProfileButton />
      </header>
      <Suspense fallback={null}>
        <TrialBannerLoader />
      </Suspense>
      <Suspense fallback={null}>
        <TasksScreen />
      </Suspense>
      <BottomNav active="attivita" />
    </main>
  );
}
