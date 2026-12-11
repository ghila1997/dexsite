import { AppearanceScreen } from "@/modules/tu/settings-screens";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Aspetto · Dexsite" };

/** Guscio fisso; il modulo lo disegna il telefono con il profilo in memoria (AppearanceScreen). */
export default function Page() {
  return (
    <main className="page">
      <SubHeader title="Aspetto" />
      <AppearanceScreen />
    </main>
  );
}
