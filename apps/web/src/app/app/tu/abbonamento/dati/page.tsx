import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { Icon } from "@/modules/aspetto/icons";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { BillingForm } from "@/modules/abbonamento/billing-form";
import { loadBillingDetails } from "@/modules/abbonamento/details-server";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Dati di fatturazione · Cantiere" };

type Search = Promise<{ esito?: string; errore?: string }>;

/** Dati di fatturazione, da Abbonamento: si cambiano e valgono dalla prossima fattura. */
export default function BillingDetailsPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="page">
      <SubHeader title="Dati di fatturazione" />
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <Details searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Details({ searchParams }: { searchParams: Search }) {
  const { esito, errore } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await sessionUser(supabase);
  if (!user) redirect("/login");
  const { details, saved, prefilled } = await loadBillingDetails(supabase);
  return (
    <>
      {esito === "salvato" && (
        <p className="sub-done" role="status">
          <Icon name="check" size={16} />
          <span>Dati salvati. Valgono dalla prossima fattura.</span>
        </p>
      )}
      {saved && esito !== "salvato" && (
        <p className="bill-warn">Le modifiche valgono dalla prossima fattura. Quelle già emesse non cambiano: per correggerne una scrivici.</p>
      )}
      {errore && (
        <p role="alert" className="error">
          {errore === "dati" ? "Alcuni dati non sono validi: controlla i campi segnati." : "Non sono riuscito a salvare. Riprova."}
        </p>
      )}
      <BillingForm initial={details} next="dati" prefilled={prefilled} submitLabel="Salva" />
    </>
  );
}
