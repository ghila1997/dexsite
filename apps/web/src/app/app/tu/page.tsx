import { BackButton } from "@/modules/aspetto/back-button";
import { BrandWordmark } from "@/modules/aspetto/brand";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createClient, sessionUser } from "@/lib/supabase/server";
import { Icon, type IconName } from "@/modules/aspetto/icons";
import { PageSkeleton } from "@/modules/aspetto/page-skeleton";
import { LogoutButton } from "@/modules/auth/logout-button";
import { RestartGuideRow } from "@/modules/guida/restart-row";
import { HelpRows } from "@/modules/pareri/help-rows";
import { initials } from "@/modules/tu/business";
import { logoUrl } from "@/modules/tu/server";
import { statusText } from "@/modules/abbonamento/access";
import { loadAccess } from "@/modules/abbonamento/server";

export const metadata = { title: "Impostazioni · Dexsite" };

export default function SettingsPage() {
  return (
    <main className="page">
      <header className="topbar">
        <BackButton fallback="/app" />
        <div className="ttl">Impostazioni</div>
        <span className="cb-space" />
      </header>
      <Suspense fallback={<PageSkeleton hero rows={4} />}>
        <Settings />
      </Suspense>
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
    access,
  ] = await Promise.all([
    sessionUser(supabase),
    supabase.from("profiles").select("business_name, vat_number, address, logo_path").maybeSingle(),
    loadAccess(supabase),
  ]);
  if (!user) redirect("/login");
  const logo = await logoUrl(supabase, profile?.logo_path);
  const facts = [profile?.vat_number ? `P.IVA ${profile.vat_number}` : null, profile?.address || null].filter(Boolean);

  return (
    <>
      <Link href="/app/tu/impresa" className="tile hero me">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="avatar big logo-img" />
        ) : (
          <span className="avatar big" aria-hidden="true">
            {initials(profile?.business_name, user.email)}
          </span>
        )}
        <span className="row-text">
          <span className="me-name">{profile?.business_name || "La tua impresa"}</span>
          {facts.length > 0 ? (
            facts.map((f) => (
              <span key={f} className="row-sub">
                {f}
              </span>
            ))
          ) : (
            <span className="row-sub">Aggiungi P.IVA, contatti e logo</span>
          )}
        </span>
        <span className="me-edit">Modifica</span>
      </Link>

      {access.kind !== "free" && (
        <Link href="/app/tu/abbonamento" className="tile set-sub">
          <span className="row-text">
            <span className="group-title">Abbonamento</span>
            <span className={access.active ? "set-sub-line" : "set-sub-line off"}>
              <span className="dot" aria-hidden="true" />
              {statusText(access)}
            </span>
          </span>
          <Icon name="next" />
        </Link>
      )}

      <h2 className="group-label">Preventivi</h2>
      <ul className="tile group rows">
        <MenuRow href="/app/tu/tariffe" icon="euro" title="Tariffe e ricarichi" sub="Costo orario, giornata, ricarico, arrotondamento" />
        <MenuRow href="/app/tu/documento" icon="doc" title="Documento PDF" sub="IVA, condizioni, compreso e non compreso, firma" />
      </ul>

      <h2 className="group-label">App</h2>
      <ul className="tile group rows">
        <MenuRow href="/app/tu/aspetto" icon="palette" title="Aspetto" sub="Sfondo e colore" />
        <MenuRow href="/app/statistiche" icon="chart" title="Statistiche" sub="Preventivi e incassi" />
        <RestartGuideRow ownerId={user.id} />
      </ul>

      <h2 className="group-label">Aiuto</h2>
      <HelpRows />

      <h2 className="group-label">Account</h2>
      <ul className="tile group rows">
        <li>
          <span className="row-open">
            <span className="set-ico" aria-hidden="true">
              <Icon name="mail" size={18} />
            </span>
            <span className="row-text">
              <span className="row-title">Email di accesso</span>
              <span className="row-sub">{user.email}</span>
            </span>
          </span>
        </li>
      </ul>

      <section className="tile stack">
        <LogoutButton />
      </section>

      <footer className="app-foot">
        <BrandWordmark />
        <span className="muted">Versione {process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "di sviluppo"}</span>
        <nav className="app-foot-links" aria-label="Informazioni">
          <Link href="/supporto">Assistenza</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/condizioni">Condizioni</Link>
        </nav>
      </footer>
    </>
  );
}

function MenuRow({ href, icon, title, sub }: { href: string; icon: IconName; title: string; sub: string }) {
  return (
    <li>
      <Link href={href} className="row-open">
        <span className="set-ico" aria-hidden="true">
          <Icon name={icon} size={18} />
        </span>
        <span className="row-text">
          <span className="row-title">{title}</span>
          <span className="row-sub">{sub}</span>
        </span>
        <Icon name="next" />
      </Link>
    </li>
  );
}
