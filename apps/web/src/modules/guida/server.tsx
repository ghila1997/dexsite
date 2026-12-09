import { createClient } from "@/lib/supabase/server";
import { Guide } from "./guide";
import { toGuideStep } from "./steps";

/** Legge il passo della guida dal profilo; niente se e' finita o se non c'e' nessuno dentro. */
export async function GuideLoader() {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("owner_id, guide_step").maybeSingle();
  if (!data) return null;
  const step = toGuideStep(data.guide_step);
  if (step === "finished") return null;
  return <Guide ownerId={data.owner_id} initial={step} />;
}
