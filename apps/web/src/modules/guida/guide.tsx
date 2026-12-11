"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createClient } from "@/lib/supabase/browser";
import { forgetPending } from "@/modules/audio/forget";
import { BrandMark, BrandWordmark } from "@/modules/aspetto/brand";
import { Icon } from "@/modules/aspetto/icons";
import { deleteInspection } from "@/modules/stato/remove";
import { advancesOn, nextStep, STEP_COUNT, stepNumber, TAP_STEPS, viewOf, type GuideStep, type View } from "./steps";

type Box = { top: number; left: number; width: number; height: number };
type Shown = { view: View; box: Box | null; host: Element | null };

const INSPECTION = /^\/app\/sopralluoghi\/([0-9a-f-]{36})$/;

/**
 * La guida al primo accesso, montata una volta nel layout dell'app. Legge lo schermo ogni 250 ms, accende il tasto
 * del passo e mette il fumetto vicino. Non blocca nulla: il tocco arriva al tasto vero, la guida se ne accorge
 * (ascolto in fase di cattura) e passa avanti. Il passo si salva nel profilo, cosi' riprende anche da un altro telefono.
 */
export function Guide({ ownerId, initial }: { ownerId: string; initial: GuideStep }) {
  const router = useRouter();
  const refreshData = useRefreshData();
  const pathname = usePathname();
  const [step, setStep] = useState<GuideStep>(initial);
  const [shown, setShown] = useState<Shown>({ view: null, box: null, host: null });
  // Un pannello aperto (es. quello di Invia mentre si condivide): la fine aspetta che si chiuda.
  const [panelOpen, setPanelOpen] = useState(false);
  const stepRef = useRef(step);
  const viewRef = useRef<View>(null);
  // Quanti vocali c'erano al "riprova": il messaggio torna solo se anche il vocale nuovo non ha voci.
  const retryAt = useRef(-1);
  // Avanti toccato nel fumetto del prezzo: vale finche' il pannello della voce resta aperto.
  const priceDone = useRef(false);
  // "Presi dal vocale" non serve: Avanti toccato, o cliente e luogo li ha completati l'artigiano (non li ha presi l'app).
  const heardDone = useRef(false);
  useEffect(() => {
    stepRef.current = step;
  }, [step]);
  const inspectionId = pathname.match(INSPECTION)?.[1] ?? null;

  const go = useCallback(
    async (s: GuideStep) => {
      setStep(s);
      await createClient().from("profiles").update({ guide_step: s }).eq("owner_id", ownerId);
    },
    [ownerId],
  );

  // Cosa c'e' sullo schermo adesso.
  useEffect(() => {
    const look = () => {
      const open = Array.from(document.querySelectorAll("dialog[open]")).some((d) => d.getClientRects().length > 0);
      setPanelOpen((o) => (o === open ? o : open));
      if (!(TAP_STEPS as readonly string[]).includes(step)) {
        viewRef.current = null;
        setShown((old) => (old.view ? { view: null, box: null, host: null } : old));
        return;
      }
      // Solo cio' che si vede: con cacheComponents la pagina lasciata (es. "Nuovo cliente" dopo Salva)
      // resta nel DOM nascosta, e il suo tasto bloccherebbe la guida su un passo gia' fatto.
      const shownEl = <T extends Element>(s: string) =>
        Array.from(document.querySelectorAll<T>(s)).find((e) => e.getClientRects().length > 0) ?? null;
      const has = (s: string) => shownEl(s) !== null;
      if (!has('[data-guide="price"]')) priceDone.current = false;
      // Il segnale e' un <span hidden>: conta se si vede la pagina che lo contiene.
      const idle = Array.from(document.querySelectorAll<HTMLElement>('[data-guide="notes-idle"]')).find(
        (e) => (e.parentElement?.getClientRects().length ?? 0) > 0,
      );
      const view = viewOf(step, {
        has,
        priceDone: priceDone.current,
        heardDone: heardDone.current,
        onInspection: inspectionId !== null,
        micError: has('[data-guide="mic-error"]'),
        notesIdle: !!idle && Number(idle.dataset.count) > retryAt.current,
      });
      viewRef.current = view;
      if (view?.kind === "tap" && ["client", "newClient", "clientSave", "place", "addressSave"].includes(view.step)) heardDone.current = true;
      const el = view?.kind === "tap" ? shownEl(view.selector) : null;
      const r = el?.getBoundingClientRect();
      const box = r && r.width > 0 ? { top: Math.round(r.top), left: Math.round(r.left), width: Math.round(r.width), height: Math.round(r.height) } : null;
      // Dentro un pannello (<dialog> modale) il fumetto va nel pannello, se no resterebbe sotto e non toccabile.
      // Anche un fumetto senza tasto (es. "Preparo il PDF" nel pannello di Invia).
      const host = (el ?? (view?.kind === "info" ? shownEl("dialog[open]") : null))?.closest("dialog[open]") ?? document.body;
      setShown((old) =>
        old.view === view || (JSON.stringify(old.view) === JSON.stringify(view) && JSON.stringify(old.box) === JSON.stringify(box) && old.host === host)
          ? old
          : { view, box, host },
      );
    };
    const first = window.setTimeout(look, 0);
    const t = window.setInterval(look, 250);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [step, inspectionId]);

  // Il tocco sul tasto acceso fa andare avanti (il tasto fa comunque il suo lavoro).
  useEffect(() => {
    const onTap = (e: Event) => {
      const v = viewRef.current;
      if (v?.kind === "tap" && v.step === "again" && (e.target as Element | null)?.closest?.(v.selector)) {
        retryAt.current = Number(document.querySelector<HTMLElement>('[data-guide="notes-idle"]')?.dataset.count ?? -1);
      }
      const from = advancesOn(stepRef.current, v);
      if (!from || v?.kind !== "tap") return;
      if ((e.target as Element | null)?.closest?.(v.selector)) void go(nextStep(from));
    };
    document.addEventListener("click", onTap, true);
    return () => document.removeEventListener("click", onTap, true);
  }, [go]);

  // "Avanti" nel fumetto del prezzo: chiude la tastiera e accende Salva (sempre in fondo al pannello).
  const toSave = () => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    priceDone.current = true;
  };

  const skip = () => {
    void go("finished").then(() => refreshData());
  };

  if (step === "welcome" && pathname === "/app") return <Welcome onStart={() => void go("record")} onLater={skip} />;
  if (step === "done" && inspectionId && !panelOpen) return <Done inspectionId={inspectionId} onKeep={() => void go("finished").then(() => router.push("/app"))} />;
  if (!shown.view || !shown.host) return null;

  const { view, box, host } = shown;
  const inDialog = host.tagName === "DIALOG";
  const vh = typeof window === "undefined" ? 800 : window.innerHeight;
  // Tasto fuori schermo (es. Salva in fondo a un pannello lungo): il fumetto resta in basso, senza freccia.
  const offscreen = box ? box.top > vh - 24 || box.top + box.height < 24 : false;
  const atTop = view.kind === "tap" && view.top === true;
  const below = box && !offscreen && !atTop ? (view.kind === "tap" && view.below === true) || box.top + box.height / 2 < vh / 2 : false;
  const arrowX = box ? Math.max(18, Math.min(box.left + box.width / 2 - 16 - 8, (typeof window === "undefined" ? 390 : window.innerWidth) - 32 - 34)) : 0;
  const number = view.kind === "tap" ? stepNumber(view.step) : view.number;

  return createPortal(
    <div className="guide" aria-live="polite">
      {box ? (
        <div
          className={inDialog || atTop || (view.kind === "tap" && view.light) ? "guide-ring" : "guide-ring dim"}
          style={{ top: box.top - 6, left: box.left - 6, width: box.width + 12, height: box.height + 12 }}
          aria-hidden="true"
        />
      ) : (
        !inDialog && <div className="guide-veil" aria-hidden="true" />
      )}
      <div
        className="guide-bubble"
        role="dialog"
        aria-label={view.hint.title}
        style={
          atTop
            ? { top: "calc(12px + env(safe-area-inset-top, 0px))" }
            : box && !offscreen
              ? below
                ? { top: box.top + box.height + 18 }
                : { bottom: vh - box.top + 18 }
              : { bottom: offscreen ? 16 : "calc(var(--dock-h) + 40px)" }
        }
      >
        {box && !offscreen && !atTop && <span className={below ? "guide-arrow up" : "guide-arrow down"} style={{ left: arrowX }} aria-hidden="true" />}
        <strong>{view.hint.title}</strong>
        <span>{view.hint.text}</span>
        <span className="guide-foot">
          <span>
            Passo {number} di {STEP_COUNT}
          </span>
          <button type="button" className="link" onClick={skip}>
            Salta la guida
          </button>
        </span>
        {view.kind === "tap" && view.step === "heard" && (
          <button
            type="button"
            className="btn small guide-next"
            onClick={() => {
              heardDone.current = true;
            }}
          >
            Avanti
          </button>
        )}
        {view.kind === "tap" && view.step === "price" && (
          <button type="button" className="btn small guide-next" onClick={toSave}>
            Avanti
          </button>
        )}
        {/* Registrare un altro vocale e' facoltativo: Avanti passa ad Anteprima. Invia e' solo spiegato: Fatto chiude. */}
        {view.kind === "tap" && (view.step === "more" || view.step === "send") && (
          <button type="button" className="btn small guide-next" onClick={() => void go(nextStep(view.step as "more" | "send"))}>
            {view.step === "send" ? "Fatto" : "Avanti"}
          </button>
        )}
      </div>
    </div>,
    host,
  );
}

function Welcome({ onStart, onLater }: { onStart: () => void; onLater: () => void }) {
  return (
    <div className="guide-welcome" role="dialog" aria-modal="true" aria-labelledby="guide-welcome-title">
      <div className="guide-welcome-top">
        <button type="button" className="link" onClick={onLater}>
          Lo guardo dopo
        </button>
      </div>
      <BrandMark size={72} decorative />
      <span className="guide-kicker">
        Benvenuto in <BrandWordmark />
      </span>
      <h1 id="guide-welcome-title">Il tuo primo preventivo, parlando</h1>
      <p className="muted">Te lo faccio fare adesso, in pochi minuti. Puoi usare un lavoro vero o inventarlo.</p>
      <ol className="tile guide-list">
        <li>
          <b>Racconti il lavoro</b>
          <span className="muted">Un vocale, come al telefono</span>
        </li>
        <li>
          <b>L&apos;app scrive le voci</b>
          <span className="muted">Misure, quantità, dove</span>
        </li>
        <li>
          <b>Metti i prezzi e lo invii</b>
          <span className="muted">In PDF, su WhatsApp o per email</span>
        </li>
      </ol>
      <button type="button" className="btn wide guide-go" onClick={onStart}>
        Iniziamo
      </button>
    </div>
  );
}

function Done({ inspectionId, onKeep }: { inspectionId: string; onKeep: () => void }) {
  const refreshData = useRefreshData();
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!sure) return setSure(true);
    setBusy(true);
    setError(null);
    try {
      const gone = await deleteInspection(createClient(), inspectionId);
      await forgetPending(gone);
      onKeep();
      refreshData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossibile eliminare. Riprova.");
      setBusy(false);
    }
  }

  return (
    <div className="guide-done-veil" role="dialog" aria-modal="true" aria-labelledby="guide-done-title">
      <div className="guide-done">
        <span className="guide-check" aria-hidden="true">
          <Icon name="check" size={28} />
        </span>
        <h2 id="guide-done-title">Fatto: il tuo primo preventivo</h2>
        <p className="muted">Ogni volta è così: racconti, metti i prezzi, invii. Prima di mandarne uno a un cliente vero, aggiungi i dati della tua impresa e il logo: vanno in testa al PDF.</p>
        <button type="button" className="btn wide" onClick={onKeep} disabled={busy}>
          Tienilo
        </button>
        <button type="button" className="btn ghost wide guide-delete" onClick={() => void remove()} disabled={busy}>
          {sure ? "Sicuro? Tocca di nuovo per eliminarlo" : "Era una prova, eliminalo"}
        </button>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <span className="muted small-note">Rivedi la guida quando vuoi da Impostazioni</span>
      </div>
    </div>
  );
}
