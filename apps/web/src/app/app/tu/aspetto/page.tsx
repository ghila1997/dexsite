import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { AppearanceForm } from "@/modules/aspetto/appearance-form";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { parseAccent, parseBg } from "@/modules/aspetto/theme";
import { SubHeader } from "@/modules/tu/sub-header";

export const metadata = { title: "Aspetto · Cantiere" };

export default function AppearancePage() {
  return (
    <main className="page">
      <SubHeader title="Aspetto" />
      <Suspense fallback={<PageSkeleton hero rows={2} />}>
        <Appearance />
      </Suspense>
    </main>
  );
}

async function Appearance() {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: profile },
  ] = await Promise.all([sessionUser(supabase), supabase.from("profiles").select("theme_bg, theme_accent").maybeSingle()]);
  if (!user) redirect("/login");
  return <AppearanceForm ownerId={user.id} initial={{ bg: parseBg(profile?.theme_bg), accent: parseAccent(profile?.theme_accent) }} />;
}
