import type { createClient } from "@/lib/supabase/server";
import { fromRow, prefillFromProfile, type BillingDetails } from "./fiscal";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** I dati di fatturazione salvati, oppure quelli presi da «La tua impresa» per non riscriverli (prefilled). */
export async function loadBillingDetails(supabase: Supabase): Promise<{ details: BillingDetails; saved: boolean; prefilled: boolean }> {
  const [{ data: row }, { data: profile }] = await Promise.all([
    supabase.from("billing_details").select("*").maybeSingle(),
    supabase.from("profiles").select("business_name, vat_number").maybeSingle(),
  ]);
  if (row) return { details: fromRow(row), saved: true, prefilled: false };
  const details = prefillFromProfile(profile);
  return { details, saved: false, prefilled: !!(details.companyName || details.vatNumber) };
}
