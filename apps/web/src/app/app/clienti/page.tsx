import Link from "next/link";
import { Suspense } from "react";
import { TrialBannerLoader } from "@/modules/abbonamento/trial-banner";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { Icon } from "@/modules/aspetto/icons";
import { ProfileButton } from "@/modules/aspetto/profile-button";
import { ClientsScreen } from "@/modules/clients/clients-screen";

export const metadata = { title: "Clienti · Dexsite" };

/** Guscio fisso; il contenuto lo disegna il telefono con i dati in memoria (ClientsScreen). */
export default function ClientsPage() {
  return (
    <main className="page">
      <header className="page-head row">
        <h1>Clienti</h1>
        <ProfileButton />
      </header>
      <Suspense fallback={null}>
        <TrialBannerLoader />
      </Suspense>
      <Suspense fallback={null}>
        <ClientsScreen />
      </Suspense>
      <div className="fab-space" aria-hidden="true" />
      <Link className="add-fab" href="/app/clienti/nuovo" aria-label="Nuovo cliente">
        <Icon name="plus" size={30} />
      </Link>
      <BottomNav active="clienti" />
    </main>
  );
}
