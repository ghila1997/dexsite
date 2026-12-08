"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { Icon, type IconName } from "./icons";
import { HOLD_MS, SLOP, dropIndex, intentOf, shiftOf, stepOf, swipeOpens, type Slot } from "./gesture-math";

/**
 * Gesti sulle righe di un elenco:
 * - tieni premuto (o prendi la maniglia) e trascina: la riga si solleva, le altre le fanno posto;
 * - scorri a sinistra o a destra: la riga resta aperta e scopre il pulsante dell'azione (Elimina, Fatta, Domani);
 *   l'azione parte solo toccando il pulsante. Un tocco altrove richiude.
 * Lo scorrimento della pagina resta libero: un tocco che va in verticale prima del mezzo secondo e' scroll.
 */

export type SwipeAction = {
  label: string;
  icon: IconName;
  tone: "danger" | "ok" | "info";
  run: () => void;
};

type Options = {
  /** Le righe nell'ordine mostrato. */
  ids: string[];
  /** Si possono trascinare (no a preventivo bloccato). */
  canDrag: boolean;
  /** Fine del trascinamento: posizione d'arrivo contata senza la riga stessa. */
  onMove?: (id: string, toIndex: number) => void;
  /** Azioni dello scorrimento; null = in quella direzione non succede niente. */
  swipe?: (id: string) => { left: SwipeAction | null; right: SwipeAction | null };
};

type Active =
  | { mode: "drag"; id: string; dy: number; to: number; from: number; step: number }
  | { mode: "swipe"; id: string; dx: number };

/** Larghezza del pulsante scoperto dallo scorrimento (px). */
export const ACTION_W = 96;

type Track = {
  id: string;
  pointerId: number;
  x: number;
  y: number;
  scrollY: number;
  mode: "wait" | "drag" | "swipe";
  timer: number | null;
  slots: Slot[];
  from: number;
  step: number;
  lastX: number;
  lastY: number;
  lastT: number;
  velocity: number;
  width: number;
};

type Listeners = {
  move: (e: globalThis.PointerEvent) => void;
  up: (e: globalThis.PointerEvent) => void;
  cancel: (e: globalThis.PointerEvent) => void;
  touch: (e: TouchEvent) => void;
};

const IGNORE = "input, select, textarea, dialog, .swipe-act, .no-gesture";

export function useRowGestures({ ids, canDrag, onMove, swipe }: Options) {
  const [active, setActive] = useState<Active | null>(null);
  // La riga rimasta aperta, con il pulsante scoperto a sinistra o a destra.
  const [open, setOpen] = useState<{ id: string; side: "left" | "right" } | null>(null);
  const track = useRef<Track | null>(null);
  const listeners = useRef<Listeners | null>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const suppressClick = useRef(false);
  const closing = useRef(false);
  const frame = useRef<number | null>(null);
  // Le funzioni piu' recenti, lette dai gestori globali senza riattaccarli.
  const latest = useRef({ ids, canDrag, onMove, swipe });
  useEffect(() => {
    latest.current = { ids, canDrag, onMove, swipe };
  });

  /** Fine del gesto: via timer, ciclo dello scroll automatico e gestori sulla finestra. */
  const end = useCallback(() => {
    const t = track.current;
    if (t?.timer) clearTimeout(t.timer);
    track.current = null;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    const l = listeners.current;
    if (l) {
      window.removeEventListener("pointermove", l.move);
      window.removeEventListener("pointerup", l.up);
      window.removeEventListener("pointercancel", l.cancel);
      window.removeEventListener("touchmove", l.touch);
      listeners.current = null;
    }
    // Il click che segue il rilascio non deve aprire il pannello della riga: lo consuma onClickCapture,
    // e il prossimo tocco riparte pulito (begin).
  }, []);

  useEffect(() => end, [end]);

  // Con una riga aperta, un tocco ovunque (tranne sul pulsante) la richiude; sulle righe non apre niente.
  useEffect(() => {
    if (!open) return;
    function close(e: Event) {
      const target = e.target as HTMLElement;
      if (target.closest(".swipe-act")) return;
      const onRow = [...els.current.values()].some((el) => el.contains(target));
      if (onRow) {
        // Questo tocco serve solo a richiudere: niente pannello e niente nuovo gesto.
        suppressClick.current = true;
        closing.current = true;
      }
      setOpen(null);
    }
    document.addEventListener("pointerdown", close, true);
    return () => document.removeEventListener("pointerdown", close, true);
  }, [open]);

  function dragDy(t: Track, clientY: number) {
    return clientY - t.y + (window.scrollY - t.scrollY);
  }

  function updateDrag(clientY: number) {
    const t = track.current;
    if (!t || t.mode !== "drag") return;
    const dy = dragDy(t, clientY);
    setActive({ mode: "drag", id: t.id, dy, to: dropIndex(t.slots, t.from, dy), from: t.from, step: t.step });
  }

  /** Vicino al bordo in alto o in basso la pagina scorre da sola mentre si trascina. */
  function autoScroll() {
    const t = track.current;
    if (!t || t.mode !== "drag") return;
    const edgeTop = 90;
    const edgeBottom = window.innerHeight - 150;
    const speed = t.lastY < edgeTop ? -Math.min(14, (edgeTop - t.lastY) / 4 + 2) : t.lastY > edgeBottom ? Math.min(14, (t.lastY - edgeBottom) / 4 + 2) : 0;
    if (speed !== 0) {
      window.scrollBy(0, speed);
      updateDrag(t.lastY);
    }
    frame.current = requestAnimationFrame(autoScroll);
  }

  function startDrag() {
    const t = track.current;
    const { ids: order, canDrag: allowed } = latest.current;
    if (!t || !allowed) return;
    const from = order.indexOf(t.id);
    if (from === -1) return;
    t.slots = order.map((id) => {
      const r = els.current.get(id)?.getBoundingClientRect();
      return { top: (r?.top ?? 0) + window.scrollY, height: r?.height ?? 0 };
    });
    t.from = from;
    t.step = stepOf(t.slots, from);
    t.mode = "drag";
    suppressClick.current = true;
    window.getSelection()?.removeAllRanges();
    setActive({ mode: "drag", id: t.id, dy: 0, to: from, from, step: t.step });
    frame.current = requestAnimationFrame(autoScroll);
  }

  function onPointerMove(e: globalThis.PointerEvent) {
    const t = track.current;
    if (!t || e.pointerId !== t.pointerId) return;
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    const now = performance.now();
    if (now > t.lastT) t.velocity = (e.clientX - t.lastX) / (now - t.lastT);
    t.lastX = e.clientX;
    t.lastY = e.clientY;
    t.lastT = now;

    if (t.mode === "wait") {
      const intent = intentOf(dx, dy);
      if (intent === "scroll") return end();
      if (intent === "swipe") {
        const acts = latest.current.swipe?.(t.id);
        if (!acts || !(dx < 0 ? acts.left : acts.right)) return end();
        if (t.timer) clearTimeout(t.timer);
        t.timer = null;
        t.mode = "swipe";
        t.x = e.clientX - Math.sign(dx) * 1;
        suppressClick.current = true;
      } else if (Math.hypot(dx, dy) > SLOP && t.timer) {
        // Si e' mosso troppo per la pressione lunga, ma non abbastanza per capire: niente trascinamento.
        clearTimeout(t.timer);
        t.timer = null;
      }
    }
    if (t.mode === "swipe") {
      const acts = latest.current.swipe?.(t.id);
      let move = e.clientX - t.x;
      // Dalla parte senza azione la riga resiste e non va oltre pochi pixel.
      if ((move < 0 && !acts?.left) || (move > 0 && !acts?.right)) move = Math.sign(move) * Math.min(Math.abs(move) / 4, 16);
      setActive({ mode: "swipe", id: t.id, dx: Math.max(-ACTION_W * 1.6, Math.min(ACTION_W * 1.6, move)) });
    }
    if (t.mode === "drag") updateDrag(e.clientY);
  }

  function onPointerUp(e: globalThis.PointerEvent) {
    const t = track.current;
    if (!t || e.pointerId !== t.pointerId) return;
    if (t.mode === "drag") {
      const dy = dragDy(t, e.clientY);
      const to = dropIndex(t.slots, t.from, dy);
      const id = t.id;
      end();
      setActive(null);
      if (to !== t.from) latest.current.onMove?.(id, to);
      return;
    }
    if (t.mode === "swipe") {
      const dx = e.clientX - t.x;
      const acts = latest.current.swipe?.(t.id);
      const action = dx < 0 ? acts?.left : acts?.right;
      const id = t.id;
      end();
      setActive(null);
      // Abbastanza lontano o con uno scatto: la riga resta aperta sul pulsante. L'azione la fa il tocco sul pulsante.
      if (action && swipeOpens(dx, t.velocity)) setOpen({ id, side: dx < 0 ? "left" : "right" });
      return;
    }
    end();
  }

  function onPointerCancel(e: globalThis.PointerEvent) {
    const t = track.current;
    if (!t || e.pointerId !== t.pointerId) return;
    end();
    setActive(null);
  }

  /** Mentre la riga e' presa, il dito non deve far scorrere la pagina (iOS lo permette solo da qui). */
  function onTouchMove(e: TouchEvent) {
    const t = track.current;
    if (t && (t.mode === "drag" || t.mode === "swipe") && e.cancelable) e.preventDefault();
  }

  function begin(e: PointerEvent<HTMLElement>, id: string, viaHandle: boolean) {
    if (closing.current) {
      closing.current = false;
      return;
    }
    if (e.button !== 0 || track.current) return;
    suppressClick.current = false;
    const target = e.target as HTMLElement;
    if (!viaHandle && target.closest(IGNORE)) return;
    const el = els.current.get(id);
    track.current = {
      id,
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      scrollY: window.scrollY,
      mode: "wait",
      timer: null,
      slots: [],
      from: 0,
      step: 0,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: performance.now(),
      velocity: 0,
      width: el?.getBoundingClientRect().width ?? 360,
    };
    const l: Listeners = { move: onPointerMove, up: onPointerUp, cancel: onPointerCancel, touch: onTouchMove };
    listeners.current = l;
    window.addEventListener("pointermove", l.move);
    window.addEventListener("pointerup", l.up);
    window.addEventListener("pointercancel", l.cancel);
    window.addEventListener("touchmove", l.touch, { passive: false });
    if (viaHandle) {
      e.preventDefault();
      startDrag();
    } else if (latest.current.canDrag) {
      track.current.timer = window.setTimeout(startDrag, HOLD_MS);
    }
  }

  /** Dalla tastiera, sulla maniglia: frecce su e giu' spostano di un posto. */
  function onHandleKey(e: KeyboardEvent<HTMLElement>, id: string) {
    const index = latest.current.ids.indexOf(id);
    if (e.key === "ArrowUp" && index > 0) {
      e.preventDefault();
      latest.current.onMove?.(id, index - 1);
    } else if (e.key === "ArrowDown" && index !== -1 && index < latest.current.ids.length - 1) {
      e.preventDefault();
      latest.current.onMove?.(id, index + 1);
    }
  }

  /** Cosa mettere sulla riga `id`: riferimento, gestori, posizione e cosa mostrare sotto. */
  function row(id: string) {
    const index = ids.indexOf(id);
    let style: CSSProperties | undefined;
    let slide: CSSProperties | undefined;
    let state: "lifted" | "shifting" | "swiping" | null = null;
    let under: SwipeAction | null = null;
    let side: "left" | "right" | null = null;
    let isOpen = false;
    if (active?.mode === "drag") {
      if (active.id === id) {
        state = "lifted";
        style = { transform: `translateY(${active.dy}px)` };
      } else {
        state = "shifting";
        const shift = shiftOf(index, active.from, active.to, active.step);
        style = shift ? { transform: `translateY(${shift}px)` } : undefined;
      }
    } else if (active?.mode === "swipe" && active.id === id) {
      state = "swiping";
      slide = { transform: `translateX(${active.dx}px)`, transition: "none" };
      const acts = swipe?.(id);
      side = active.dx < 0 ? "left" : active.dx > 0 ? "right" : null;
      under = side === "left" ? (acts?.left ?? null) : side === "right" ? (acts?.right ?? null) : null;
    } else if (open?.id === id) {
      const acts = swipe?.(id);
      side = open.side;
      under = side === "left" ? (acts?.left ?? null) : (acts?.right ?? null);
      if (under) {
        state = "swiping";
        isOpen = true;
        slide = { transform: `translateX(${side === "left" ? -ACTION_W : ACTION_W}px)` };
      }
    }
    return {
      liProps: {
        ref: (el: HTMLElement | null) => {
          if (el) els.current.set(id, el);
          else els.current.delete(id);
        },
        onPointerDown: (e: PointerEvent<HTMLElement>) => begin(e, id, false),
        onClickCapture: (e: MouseEvent<HTMLElement>) => {
          if (!suppressClick.current) return;
          suppressClick.current = false;
          e.preventDefault();
          e.stopPropagation();
        },
        // Col mouse un link si trascinerebbe come file: qui il trascinamento e' nostro.
        onDragStart: (e: MouseEvent<HTMLElement>) => e.preventDefault(),
        onContextMenu: (e: MouseEvent<HTMLElement>) => {
          // Pressione lunga: niente menu del telefono sopra la riga.
          if (canDrag && !(e.target as HTMLElement).closest(IGNORE)) e.preventDefault();
        },
        "data-gesture": state ?? undefined,
        style,
      },
      handleProps: canDrag
        ? {
            onPointerDown: (e: PointerEvent<HTMLElement>) => {
              e.stopPropagation();
              begin(e, id, true);
            },
            onKeyDown: (e: KeyboardEvent<HTMLElement>) => onHandleKey(e, id),
          }
        : null,
      slide,
      under,
      side,
      isOpen,
      /** Tocco sul pulsante scoperto: richiude la riga e fa l'azione. */
      act: () => {
        setOpen(null);
        under?.run();
      },
    };
  }

  return { row, dragging: active?.mode === "drag" };
}

export type RowGesture = ReturnType<ReturnType<typeof useRowGestures>["row"]>;

/** Il contenuto di una riga con i gesti: sotto l'azione dello scorrimento, sopra la riga che scorre. */
export function GestureBody({ g, className, children }: { g: RowGesture; className?: string; children: ReactNode }) {
  return (
    <>
      {g.under && (
        <span className={`swipe-under ${g.under.tone} ${g.side === "left" ? "to-left" : "to-right"}`} aria-hidden={g.isOpen ? undefined : true}>
          {g.isOpen ? (
            <button type="button" className="swipe-act" onClick={g.act}>
              <Icon name={g.under.icon} size={20} />
              {g.under.label}
            </button>
          ) : (
            <>
              <Icon name={g.under.icon} size={20} />
              {g.under.label}
            </>
          )}
        </span>
      )}
      <div className={className ? `row-slide ${className}` : "row-slide"} style={g.slide}>
        {children}
      </div>
    </>
  );
}

/** Maniglia a destra della riga: si prende e si trascina subito; con la tastiera, frecce su e giu'. */
export function RowHandle({ g, title }: { g: RowGesture; title: string }) {
  if (!g.handleProps) return null;
  return (
    <button type="button" className="row-handle" aria-label={`Sposta «${title}» (frecce su e giù)`} {...g.handleProps}>
      <Icon name="grip" size={20} />
    </button>
  );
}
