import { redirect } from "next/navigation";
import { BottomNav } from "@/modules/aspetto/bottom-nav";
import { Suspense } from "react";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { LogoutButton } from "@/modules/auth/logout-button";
import { AppearanceForm } from "@/modules/aspetto/appearance-form";
import { parseAccent, parseBg } from "@/modules/aspetto/theme";

export const metadata = { title: "Impostazioni · Cantiere" };

export default function SettingsPage() {
  return (
    <main className="page">
      <header className="page-head">
        <h1>Impostazioni</h1>
      </header>
      <Suspense fallback={<PageSkeleton hero rows={2} />}>
        <Settings />
      </Suspense>
      <BottomNav active="impostazioni" />
    </main>
  );
}

async function Settings() {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: profile },
  ] = await Promise.all([sessionUser(supabase), supabase.from("profiles").select("theme_bg, theme_accent").maybeSingle()]);
  if (!user) redirect("/login");

  return (
    <>
      <AppearanceForm
        ownerId={user.id}
        initial={{ bg: parseBg(profile?.theme_bg), accent: parseAccent(profile?.theme_accent) }}
      />
      <section className="tile stack">
        <h2>Account</h2>
        <p className="muted">Sei dentro come {user.email}</p>
        <LogoutButton />
      </section>
    </>
  );
}
