import { Suspense } from "react";
import { InspectionScreen } from "@/modules/documento/inspection-screen";

export const metadata = { title: "Sopralluogo · Dexsite" };

/** Guscio fisso; la scheda la disegna il telefono con i dati in memoria o preparati in anticipo (InspectionScreen). */
export default function InspectionPage() {
  return (
    <main className="page with-dock">
      <Suspense fallback={null}>
        <InspectionScreen />
      </Suspense>
    </main>
  );
}
