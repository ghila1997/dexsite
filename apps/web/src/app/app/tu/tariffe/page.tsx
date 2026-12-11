import { RatesScreen } from "@/modules/tu/settings-screens";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Tariffe e ricarichi · Dexsite" };

/** Guscio fisso; il modulo lo disegna il telefono con il profilo in memoria (RatesScreen). */
export default function Page() {
  return (
    <main className="page">
      <SubHeader title="Tariffe e ricarichi" />
      <RatesScreen />
    </main>
  );
}
