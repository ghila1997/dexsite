import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { LogoutButton } from "@/modules/auth/logout-button";

export const metadata = { title: "Cantiere" };

export default function AppPage() {
  return (
    <main className="home">
      <h1>Cantiere</h1>
      <Suspense fallback={<p>Caricamento…</p>}>
        <Account />
      </Suspense>
    </main>
  );
}

async function Account() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Legge il proprio profilo: prova che la RLS lascia passare le righe dell'utente.
  const { data: profile } = await supabase.from("profiles").select("owner_id").maybeSingle();

  return (
    <>
      <p>
        Sei dentro come <strong>{user.email}</strong>
      </p>
      <p className="muted">Profilo: {profile ? "ok" : "non trovato"}</p>
      <Link className="button" href="/app/clienti">
        Clienti e sopralluoghi
      </Link>
      <Link className="button secondary-link" href="/app/listino">
        Listino e costo orario
      </Link>
      <LogoutButton />
    </>
  );
}
