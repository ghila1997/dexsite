"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/browser";
import { LEGACY_THEME_STORAGE_KEY, THEME_STORAGE_KEY } from "./boot";
import { Icon } from "./icons";
import { DEFAULT_BG, otherBg, parseBg, resolveTheme, themeCss, type ThemeBg } from "./theme";
import { setBarColor } from "./theme-sync";

/** Il tema in uso sul telefono. Lo aggiorna ThemeSync (valore salvato) e il tasto stesso. */
let current: ThemeBg | null = null;
const listeners = new Set<() => void>();

export function setCurrentBg(bg: ThemeBg) {
  if (current === bg) return;
  current = bg;
  listeners.forEach((l) => l());
}

function readCurrent(): ThemeBg {
  if (current) return current;
  try {
    // Prima che arrivi il profilo: il tema ricordato sul telefono, lo stesso che ha applicato lo script di avvio.
    const stored = JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) || localStorage.getItem(LEGACY_THEME_STORAGE_KEY) || "null") as { bg?: unknown } | null;
    return parseBg(stored?.bg);
  } catch {
    return DEFAULT_BG;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Applica un tema a tutta la pagina subito, senza aspettare il server, e lo ricorda sul telefono. */
function applyNow(bg: ThemeBg) {
  const theme = resolveTheme(bg);
  const css = themeCss(theme);
  // Lo stile sulla radice vince su quello del server finche' non arriva quello nuovo (ThemeSync lo toglie).
  document.documentElement.setAttribute("style", css);
  setBarColor(theme.themeColor);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ css, color: theme.themeColor, bg }));
  } catch {
    // Memoria del browser non disponibile: alla prossima apertura vale il profilo.
  }
  setCurrentBg(bg);
}

/** Tasto tondo accanto all'ingranaggio: sole sul Grafite (passa al Chiaro), luna sul Chiaro (passa al Grafite). */
export function ThemeToggle() {
  const router = useRouter();
  const bg = useSyncExternalStore(subscribe, readCurrent, () => DEFAULT_BG);
  const next = otherBg(bg);

  async function toggle() {
    const before = bg;
    applyNow(next);
    const supabase = createClient();
    const { data } = await supabase.auth.getSession();
    const ownerId = data.session?.user.id;
    if (!ownerId) return applyNow(before);
    const { error } = await supabase.from("profiles").update({ theme_bg: next }).eq("owner_id", ownerId);
    // Non salvato (niente rete): si torna al tema di prima, cosi' telefono e profilo restano uguali.
    if (error) return applyNow(before);
    router.refresh();
  }

  return (
    <button
      type="button"
      className="cb theme-btn"
      aria-label={next === "chiaro" ? "Passa al tema chiaro" : "Passa al tema scuro"}
      onClick={() => void toggle()}
    >
      <Icon name={bg === "grafite" ? "sun" : "moon"} />
    </button>
  );
}
