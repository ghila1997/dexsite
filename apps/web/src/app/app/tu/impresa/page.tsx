import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { initials } from "@/modules/tu/business";
import { BusinessForm } from "@/modules/tu/business-form";
import { logoUrl } from "@/modules/tu/server";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Dati dell'impresa · Dexsite" };

export default function BusinessPage() {
  return (
    <main className="page">
      <SubHeader title="Dati dell'impresa" />
      <Suspense fallback={<PageSkeleton hero rows={2} />}>
        <Business />
      </Suspense>
    </main>
  );
}

async function Business() {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: p },
  ] = await Promise.all([
    sessionUser(supabase),
    supabase.from("profiles").select("first_name, last_name, business_name, vat_number, phone, contact_email, address, logo_path").maybeSingle(),
  ]);
  if (!user) redirect("/login");
  const logo = await logoUrl(supabase, p?.logo_path);
  return (
    <BusinessForm
      ownerId={user.id}
      logoUrl={logo}
      initialsText={initials(p?.business_name, user.email)}
      initial={{
        first_name: p?.first_name ?? null,
        last_name: p?.last_name ?? null,
        business_name: p?.business_name ?? null,
        vat_number: p?.vat_number ?? null,
        phone: p?.phone ?? null,
        contact_email: p?.contact_email ?? null,
        address: p?.address ?? null,
      }}
    />
  );
}
