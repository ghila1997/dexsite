import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { clientInitials } from "@/modules/clients/contact";
import { Icon } from "./icons";

/** Tasto tondo con le iniziali dell'impresa: porta a Profilo e impostazioni da ogni pagina principale. */
export function ProfileLink({ name }: { name: string | null }) {
  return (
    <Link href="/app/tu" className="cb profile-btn" aria-label="Profilo e impostazioni">
      {name ? clientInitials(name) : <Icon name="settings" />}
    </Link>
  );
}

async function ProfileFromDb() {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("business_name").maybeSingle();
  return <ProfileLink name={data?.business_name?.trim() || null} />;
}

/** Versione che legge da sola il nome dell'impresa (Attività, Clienti, Listino). */
export function ProfileButton() {
  return (
    <Suspense fallback={<span className="cb profile-btn" aria-hidden="true" />}>
      <ProfileFromDb />
    </Suspense>
  );
}
