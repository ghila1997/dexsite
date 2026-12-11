import { Suspense } from "react";
import { SubscriptionRow } from "@/modules/abbonamento/subscription-row";
import { BackButton } from "@/modules/aspetto/back-button";
import { SettingsScreen } from "@/modules/tu/settings-screens";

export const metadata = { title: "Impostazioni · Dexsite" };

/** Guscio fisso; il contenuto lo disegna il telefono (SettingsScreen). La riga Abbonamento arriva dal server. */
export default function SettingsPage() {
  return (
    <main className="page">
      <header className="topbar">
        <BackButton fallback="/app" />
        <div className="ttl">Impostazioni</div>
        <span className="cb-space" />
      </header>
      <SettingsScreen
        version={process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "di sviluppo"}
        subscription={
          <Suspense fallback={null}>
            <SubscriptionRow />
          </Suspense>
        }
      />
    </main>
  );
}
