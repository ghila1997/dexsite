import { BusinessScreen } from "@/modules/tu/settings-screens";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Dati dell'impresa · Dexsite" };

/** Guscio fisso; il modulo lo disegna il telefono con il profilo in memoria (BusinessScreen). */
export default function Page() {
  return (
    <main className="page">
      <SubHeader title="Dati dell'impresa" />
      <BusinessScreen />
    </main>
  );
}
