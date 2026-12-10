"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/modules/aspetto/icons";

/**
 * Le pagine di Stripe (portale) si aprono dopo un giro dal server, anche un paio di secondi: appena si tocca,
 * la voce mostra "Apro…" con la rotellina e le altre si fermano, cosi' non sembra bloccata e non si tocca due volte.
 */
export function usePortalBusy() {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    // Tornando indietro dal portale il browser puo' rimostrare la pagina com'era: la rotellina si toglie.
    const back = () => setBusy(false);
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);
  return [busy, () => setBusy(true)] as const;
}

/**
 * Tornando dalla pagina di Stripe con il tasto indietro il browser rimostra la pagina com'era prima
 * (es. ancora "Disdetto" dopo aver riattivato): qui si rileggono i dati appena la pagina torna visibile.
 */
export function RefreshOnReturn() {
  const router = useRouter();
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) router.refresh();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    window.addEventListener("pageshow", onShow);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("pageshow", onShow);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router]);
  return null;
}

export function PortalRow({ flow, icon, title, sub }: { flow: string; icon: IconName; title: string; sub: string }) {
  const [busy, start] = usePortalBusy();
  return (
    <li>
      <form action="/api/billing/portal" method="post" onSubmit={start}>
        <input type="hidden" name="flow" value={flow} />
        <button type="submit" className="row-open" disabled={busy} aria-busy={busy}>
          <span className="set-ico" aria-hidden="true">
            <Icon name={icon} size={18} />
          </span>
          <span className="row-text">
            <span className="row-title">{title}</span>
            <span className="row-sub">{busy ? "Apro la pagina di Stripe…" : sub}</span>
          </span>
          {busy ? <span className="todo-spin" aria-hidden="true" /> : <Icon name="next" />}
        </button>
      </form>
    </li>
  );
}

export function PortalLink({ flow, className, children }: { flow: string; className: string; children: ReactNode }) {
  const [busy, start] = usePortalBusy();
  return (
    <form action="/api/billing/portal" method="post" className={className} onSubmit={start}>
      <input type="hidden" name="flow" value={flow} />
      <button type="submit" className="link" disabled={busy} aria-busy={busy}>
        {busy ? "Apro la pagina di Stripe…" : children}
      </button>
    </form>
  );
}

