import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getBillingEnv, loadReceipts } from "@/lib/stripe";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { SubmitButton } from "@/modules/abbonamento/submit-button";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Intestazione delle ricevute · Cantiere" };

type Search = Promise<{ errore?: string }>;

export default function DetailsPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="page">
      <SubHeader title="Intestazione" />
      <Suspense fallback={<PageSkeleton rows={3} />}>
        <Details searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Details({ searchParams }: { searchParams: Search }) {
  const { errore } = await searchParams;
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: row },
  ] = await Promise.all([sessionUser(supabase), supabase.from("billing").select("stripe_customer_id").maybeSingle()]);
  if (!user) redirect("/login");
  if (!row?.stripe_customer_id) redirect("/app/tu/abbonamento");
  let data = null;
  try {
    data = await loadReceipts(getBillingEnv(), row.stripe_customer_id);
  } catch {
    data = null;
  }
  const d = data?.details;
  return (
    <form action="/api/billing/details" method="post" className="form tile">
      <p className="muted">Come compaiono le ricevute dell&apos;abbonamento. Vale dalle prossime.</p>
      <label>
        Intestatario
        <input name="name" defaultValue={d?.name ?? ""} maxLength={120} autoComplete="organization" required />
      </label>
      <label>
        Indirizzo
        <input name="line1" defaultValue={d?.line1 ?? ""} maxLength={120} autoComplete="address-line1" />
      </label>
      <div className="fields">
        <label>
          CAP
          <input name="postal_code" defaultValue={d?.postalCode ?? ""} inputMode="numeric" maxLength={5} autoComplete="postal-code" />
        </label>
        <label>
          Città
          <input name="city" defaultValue={d?.city ?? ""} maxLength={80} autoComplete="address-level2" />
        </label>
      </div>
      <div className="fields">
        <label>
          Provincia
          <input name="province" defaultValue={d?.province ?? ""} maxLength={2} placeholder="CE" autoCapitalize="characters" />
        </label>
        <label>
          Partita IVA
          <input name="vat" defaultValue={d?.vat ?? ""} inputMode="numeric" maxLength={16} />
        </label>
      </div>
      {errore === "piva" && (
        <p role="alert" className="error">
          La partita IVA deve avere 11 cifre.
        </p>
      )}
      {errore === "nome" && (
        <p role="alert" className="error">
          Scrivi a chi intestare le ricevute.
        </p>
      )}
      {errore === "1" && (
        <p role="alert" className="error">
          Non sono riuscito a salvare. Riprova.
        </p>
      )}
      <SubmitButton label="Salva" busyLabel="Salvo…" />
    </form>
  );
}
