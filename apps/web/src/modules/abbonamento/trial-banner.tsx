import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Icon } from "@/modules/aspetto/icons";
import { bannerOf, type Access } from "./access";
import { loadAccess } from "./server";

/** Il banner della prova (o dell'abbonamento da sistemare) in cima alle pagine principali. Niente se e' tutto a posto. */
export function TrialBanner({ access, now }: { access: Access; now: Date }) {
  const b = bannerOf(access, now);
  if (!b) return null;
  return (
    <Link href={b.href} className={`tile trial-banner ${b.tone}`}>
      {b.tone === "warn" && <Icon name="clock" size={22} />}
      <span className="row-text">
        <span className="trial-title">{b.title}</span>
        {b.sub && <span className="trial-sub">{b.sub}</span>}
        {b.progress !== null && (
          <span className="trial-bar" aria-hidden="true">
            <span style={{ width: `${Math.round(b.progress * 100)}%` }} />
          </span>
        )}
      </span>
      <span className="trial-cta">{b.cta}</span>
    </Link>
  );
}

/** Per le pagine che non caricano gia' lo stato dell'abbonamento. */
export async function TrialBannerLoader() {
  const supabase = await createClient();
  const access = await loadAccess(supabase);
  return <TrialBanner access={access} now={new Date()} />;
}
