import { DocumentScreen } from "@/modules/tu/settings-screens";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Documento PDF · Dexsite" };

/** Guscio fisso; il modulo lo disegna il telefono con il profilo in memoria (DocumentScreen). */
export default function Page() {
  return (
    <main className="page">
      <SubHeader title="Documento PDF" />
      <DocumentScreen />
    </main>
  );
}
