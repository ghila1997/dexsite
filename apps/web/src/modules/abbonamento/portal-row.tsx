"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";

/**
 * Le pagine di Stripe (portale) si aprono dopo un giro dal server, anche un paio di secondi: appena si tocca,
 * la voce mostra "Apro…" con la rotellina e le altre si fermano, cosi' non sembra bloccata e non si tocca due volte.
 */
function usePortalBusy() {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    // Tornando indietro dal portale il browser puo' rimostrare la pagina com'era: la rotellina si toglie.
    const back = () => setBusy(false);
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);
  return [busy, () => setBusy(true)] as const;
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

/** Una riga dell'elenco che apre un pannello di conferma (cambio di piano, annullamento del cambio). */
function ConfirmRow({ icon, title, sub, children }: { icon: IconName; title: string; sub: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <button type="button" className="row-open" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className="set-ico" aria-hidden="true">
          <Icon name={icon} size={18} />
        </span>
        <span className="row-text">
          <span className="row-title">{title}</span>
          <span className="row-sub">{sub}</span>
        </span>
        <Icon name="next" />
      </button>
      {open && (
        <Sheet title={title} onClose={() => setOpen(false)}>
          {children(() => setOpen(false))}
        </Sheet>
      )}
    </li>
  );
}

function SwitchForm({ action, label, onCancel }: { action: "schedule" | "undo"; label: string; onCancel: () => void }) {
  const [busy, start] = usePortalBusy();
  return (
    <form action="/api/billing/switch" method="post" className="switch-acts" onSubmit={start}>
      <input type="hidden" name="action" value={action} />
      <button type="button" className="btn ghost" onClick={onCancel} disabled={busy}>
        Indietro
      </button>
      <button type="submit" className="btn" disabled={busy} aria-busy={busy}>
        {busy ? "Un momento…" : label}
      </button>
    </form>
  );
}

/**
 * Cambio di piano a fine periodo. Senza cambio prenotato: "Passa all'annuale" (o "al mensile") con la conferma che dice
 * data e prezzo; con il cambio prenotato: la riga lo ricorda e permette di annullarlo.
 */
export function SwitchRow({
  target,
  when,
  price,
  current,
  saving,
  pending,
  trial,
}: {
  target: "month" | "year";
  /** Data del prossimo addebito, gia' scritta ("22 dicembre"). */
  when: string;
  /** Prezzo del piano nuovo, gia' scritto ("350 €"); null se Stripe non ha risposto. */
  price: string | null;
  /** Prezzo di adesso, gia' scritto ("35 €"). */
  current: string;
  /** Per l'annuale: "invece di 420 €". */
  saving: string | null;
  pending: boolean;
  /** Ancora in prova gratuita: si finisce la prova, non un periodo pagato. */
  trial: boolean;
}) {
  const toYear = target === "year";
  const plan = toYear ? "annuale" : "mensile";
  const every = toYear ? "all'anno" : "al mese";
  if (pending) {
    return (
      <ConfirmRow icon="refresh" title={`${toYear ? "Passi all'annuale" : "Passi al mensile"} dal ${when}`} sub="Cambio prenotato · tocca per annullarlo">
        {(close) => (
          <div className="stack">
            <p>
              Il cambio non parte: resti sul piano di adesso, <b>{current}</b> {toYear ? "al mese" : "all'anno"}, e si rinnova come sempre.
            </p>
            <SwitchForm action="undo" label="Annulla il cambio" onCancel={close} />
          </div>
        )}
      </ConfirmRow>
    );
  }
  const title = toYear ? "Passa all'annuale" : "Passa al mensile";
  const sub = toYear
    ? price
      ? `${price} all'anno${saving ? ` ${saving}` : ""}: due mesi gratis`
      : "Un anno intero con due mesi gratis"
    : price
      ? `${price} al mese, dalla fine dell'anno pagato`
      : "Dalla fine dell'anno pagato";
  return (
    <ConfirmRow icon="refresh" title={title} sub={sub}>
      {(close) => (
        <div className="stack">
          <p>
            {trial ? "Finisci la prova gratuita." : `Finisci ${toYear ? "il mese" : "l'anno"} che hai già pagato.`} Dal <b>{when}</b> paghi{" "}
            <b>
              {price ?? `il piano ${plan}`} {price ? every : ""}
            </b>
            {toYear && saving ? ` ${saving}: due mesi gratis.` : "."}
          </p>
          <p className="muted">Fino al {when} puoi annullare il cambio da questa pagina. Niente addebiti prima di quella data.</p>
          <SwitchForm action="schedule" label={`${title} dal ${when}`} onCancel={close} />
        </div>
      )}
    </ConfirmRow>
  );
}
