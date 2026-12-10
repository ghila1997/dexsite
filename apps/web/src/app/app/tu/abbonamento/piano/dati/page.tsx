import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { BillingForm } from "@/modules/abbonamento/billing-form";
import { loadBillingDetails } from "@/modules/abbonamento/details-server";
import { FlowSteps } from "@/modules/abbonamento/flow-steps";
import { loadAccess } from "@/modules/abbonamento/server";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Dati di fatturazione · Cantiere" };

type Search = Promise<{ piano?: string; errore?: string }>;

/** Passo 2 di 3 per abbonarsi: a chi intestare la fattura. */
export default function PlanDetailsPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="page">
      <SubHeader title="Abbonati" />
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <Details searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Details({ searchParams }: { searchParams: Search }) {
  const { piano, errore } = await searchParams;
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    access,
  ] = await Promise.all([sessionUser(supabase), loadAccess(supabase)]);
  if (!user) redirect("/login");
  if (access.kind !== "trial" && access.kind !== "expired") redirect("/app/tu/abbonamento");
  const plan = piano === "month" ? "month" : "year";
  const { details, prefilled } = await loadBillingDetails(supabase);
  return (
    <>
      <FlowSteps step={2} />
      <h1 className="sub-title">A chi intestiamo la fattura?</h1>
      {errore && (
        <p role="alert" className="error">
          {errore === "dati" ? "Alcuni dati non sono validi: controlla i campi segnati." : "Non sono riuscito a salvare. Riprova."}
        </p>
      )}
      <BillingForm initial={details} next="riepilogo" plan={plan} prefilled={prefilled} submitLabel="Continua" />
    </>
  );
}
