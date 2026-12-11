import { BackButton } from "@/modules/aspetto/back-button";
import { StatsScreen } from "@/modules/stato/stats-screen";

export const metadata = { title: "Andamento · Dexsite" };

/** Guscio fisso; il contenuto lo disegna il telefono con i dati della Home in memoria (StatsScreen). */
export default function StatsPage() {
  return (
    <main className="page">
      <header className="topbar">
        <BackButton fallback="/app" />
        <div className="ttl">Andamento</div>
        <span className="cb-space" />
      </header>
      <StatsScreen />
    </main>
  );
}
