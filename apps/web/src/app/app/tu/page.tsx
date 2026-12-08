import { BackButton } from "@/modules/aspetto/back-button";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { Icon } from "@/modules/aspetto/icons";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { LogoutButton } from "@/modules/auth/logout-button";
import { initials } from "@/modules/tu/business";
import { logoUrl } from "@/modules/tu/server";
import { statusText } from "@/modules/abbonamento/access";
import { loadAccess } from "@/modules/abbonamento/server";

export const metadata = { title: "Profilo · Cantiere" };

export default function TuPage() {
  return (
    <main className="page">
      <header className="topbar">
        <BackButton fallback="/app" />
        <div className="ttl">Profilo</div>
        <span className="cb-space" />
      </header>
      <Suspense fallback={<PageSkeleton hero rows={2} />}>
        <Tu />
      </Suspense>
    </main>
  );
}

async function Tu() {
  const supabase = await createClient();
  const [
    {
      data: { user },
    },
    { data: profile },
    access,
  ] = await Promise.all([sessionUser(supabase), supabase.from("profiles").select("business_name, logo_path").maybeSingle(), loadAccess(supabase)]);
  if (!user) redirect("/login");
  const logo = await logoUrl(supabase, profile?.logo_path);

  return (
    <>
      <section className="me">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="avatar big logo-img" />
        ) : (
          <span className="avatar big" aria-hidden="true">
            {initials(profile?.business_name, user.email)}
          </span>
        )}
        <span className="stack-xs">
          <h1>{profile?.business_name || "Profilo"}</h1>
          <span className="muted">{user.email}</span>
        </span>
      </section>

      <ul className="tile group rows">
        <MenuRow href="/app/tu/impresa" title="Dati dell'impresa" sub="Nome, P.IVA, contatti, logo" />
        <MenuRow href="/app/tu/prezzi" title="Prezzi" sub="Tariffe, IVA, condizioni" />
        <MenuRow href="/app/tu/aspetto" title="Aspetto" sub="Sfondo e colore" />
        <MenuRow href="/app/tu/abbonamento" title="Abbonamento" sub={statusText(access)} />
      </ul>

      <section className="tile stack">
        <LogoutButton />
      </section>
    </>
  );
}

function MenuRow({ href, title, sub }: { href: string; title: string; sub: string }) {
  return (
    <li>
      <Link href={href} className="row-open">
        <span className="row-text">
          <span className="row-title">{title}</span>
          <span className="row-sub">{sub}</span>
        </span>
        <Icon name="next" />
      </Link>
    </li>
  );
}
