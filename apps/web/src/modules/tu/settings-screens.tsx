"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { BrandWordmark } from "@/modules/aspetto/brand";
import { AppearanceForm } from "@/modules/aspetto/appearance-form";
import { Icon, type IconName } from "@/modules/aspetto/icons";
import { parseAccent, parseBg } from "@/modules/aspetto/theme";
import { LogoutButton } from "@/modules/auth/logout-button";
import { RestartGuideRow } from "@/modules/guida/restart-row";
import { LaborRatesForm } from "@/modules/listino/labor-rates-form";
import { logoQuery, profileQuery, sessionQuery } from "@/modules/memoria/queries";
import { Waiting } from "@/modules/memoria/waiting";
import { HelpRows } from "@/modules/pareri/help-rows";
import { toGroupMode, toPriceLevel } from "@/modules/preventivo/settings";
import { toRounding } from "@/modules/prezzi/pricing";
import { initials } from "./business";
import { BusinessForm } from "./business-form";
import { DefaultsForm } from "./defaults-form";

/**
 * Impostazioni e le sue sottopagine disegnate sul telefono. Leggono tutte lo stesso profilo, che aprendo
 * Impostazioni e' gia' pronto per tutte. I moduli prendono i valori una volta, quando si aprono: un aggiornamento
 * in sottofondo non cancella quello che si sta scrivendo.
 */
function useProfile() {
  const profile = useQuery(profileQuery);
  const session = useQuery(sessionQuery);
  const ready = profile.isSuccess && session.isSuccess && !!session.data;
  return { profile: profile.data ?? null, user: session.data ?? null, ready, error: profile.isError && !profile.data };
}

export function SettingsScreen({ subscription, version }: { subscription: ReactNode; version: string }) {
  const { profile, user, ready, error } = useProfile();
  const logo = useQuery(logoQuery(profile?.logo_path));
  if (!ready || !user) return <Waiting error={error} />;
  const facts = [profile?.vat_number ? `P.IVA ${profile.vat_number}` : null, profile?.address || null].filter(Boolean) as string[];

  return (
    <>
      <Link href="/app/tu/impresa" className="tile hero me">
        {logo.data ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo.data} alt="" className="avatar big logo-img" />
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

      {subscription}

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
        <span className="muted">Versione {version}</span>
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

export function BusinessScreen() {
  const { profile: p, user, ready, error } = useProfile();
  const logo = useQuery(logoQuery(p?.logo_path));
  // Il modulo mostra il logo che c'e': si aspetta il suo indirizzo solo se un logo c'e'.
  if (!ready || !user || (p?.logo_path && logo.isPending)) return <Waiting error={error} />;
  return (
    <BusinessForm
      ownerId={user.id}
      logoUrl={logo.data ?? null}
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

export function RatesScreen() {
  const { profile: p, user, ready, error } = useProfile();
  if (!ready || !user) return <Waiting error={error} />;
  return (
    <LaborRatesForm
      ownerId={user.id}
      initial={{
        hourlyRate: p?.hourly_rate ?? null,
        dailyRate: p?.daily_rate ?? null,
        cost: p?.hourly_cost ?? null,
        markup: p?.default_markup ?? null,
        rounding: toRounding(p?.price_rounding),
      }}
    />
  );
}

export function DocumentScreen() {
  const { profile: p, user, ready, error } = useProfile();
  if (!ready || !user) return <Waiting error={error} />;
  return (
    <DefaultsForm
      ownerId={user.id}
      initial={{
        vatRate: p?.default_vat_rate ?? 22,
        groupMode: toGroupMode(p?.default_group_mode),
        priceLevel: toPriceLevel(p?.default_price_view),
        includedNotes: p?.default_included_notes ?? null,
        excludedNotes: p?.default_excluded_notes ?? null,
        conditions: p?.default_conditions ?? null,
        signature: p?.pdf_signature ?? true,
      }}
    />
  );
}

export function AppearanceScreen() {
  const { profile, user, ready, error } = useProfile();
  if (!ready || !user) return <Waiting error={error} />;
  return <AppearanceForm ownerId={user.id} initial={{ bg: parseBg(profile?.theme_bg), accent: parseAccent(profile?.theme_accent) }} />;
}
