"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import {
  ACCENT_SETS,
  BG_SETS,
  THEME_ACCENTS,
  THEME_BGS,
  isAccentKey,
  parseHex,
  resolveTheme,
  type ThemeBg,
} from "./theme";
import { setBarColor } from "./theme-sync";

type Props = { ownerId: string; initial: { bg: ThemeBg; accent: string } };

const START_CUSTOM = ACCENT_SETS.blu.base;

/** Impostazioni → Aspetto. La scelta si vede subito su tutta la pagina; resta solo con "Salva". */
export function AppearanceForm({ ownerId, initial }: Props) {
  const router = useRouter();
  const [bg, setBg] = useState<ThemeBg>(initial.bg);
  const [accent, setAccent] = useState<string>(initial.accent);
  const [custom, setCustom] = useState<string>(isAccentKey(initial.accent) ? START_CUSTOM : initial.accent);
  const [saved, setSaved] = useState(initial);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const theme = resolveTheme({ bg, accent });
  const dirty = bg !== saved.bg || accent !== saved.accent;

  // Anteprima dal vivo: le variabili sulla radice della pagina vincono su quelle del server.
  useEffect(() => {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(theme.vars)) root.style.setProperty(`--${k}`, v);
    root.style.setProperty("color-scheme", theme.dark ? "dark" : "light");
    setBarColor(theme.themeColor);
  }, [theme]);

  // Uscendo senza salvare torna l'aspetto salvato (anche il colore della barra).
  const savedBar = useRef(resolveTheme(initial).themeColor);
  useEffect(() => {
    savedBar.current = resolveTheme(saved).themeColor;
  }, [saved]);
  useEffect(() => {
    const bar = savedBar;
    return () => {
      document.documentElement.removeAttribute("style");
      setBarColor(bar.current);
    };
  }, []);

  async function save() {
    setMessage(null);
    setBusy(true);
    const { error } = await createClient()
      .from("profiles")
      .update({ theme_bg: bg, theme_accent: accent })
      .eq("owner_id", ownerId);
    setBusy(false);
    if (error) return setMessage({ ok: false, text: "Non riesco a salvare l'aspetto. Riprova." });
    setSaved({ bg, accent });
    setMessage({ ok: true, text: "Salvato. Lo ritrovi su ogni telefono con cui entri." });
    router.refresh();
  }

  function pickCustom(value: string) {
    const hex = parseHex(value);
    if (!hex) return;
    setCustom(hex);
    setAccent(hex);
  }

  const customOn = !isAccentKey(accent);

  return (
    <section className="tile stack" aria-labelledby="aspetto-title">
      <h2 id="aspetto-title">Aspetto</h2>

      <div className="stack-sm">
        <span className="label">Fondo</span>
        <div className="swatches">
          {THEME_BGS.map((k) => {
            const s = BG_SETS[k].v;
            return (
              <button
                key={k}
                type="button"
                className="swatch-btn"
                aria-pressed={bg === k}
                onClick={() => setBg(k)}
              >
                <i style={{ background: `linear-gradient(135deg, ${s.bg} 50%, ${s.hero} 50%)` }} />
                {BG_SETS[k].name}
              </button>
            );
          })}
        </div>
        {bg === "chiaro" && <span className="muted">Il più leggibile sotto il sole.</span>}
      </div>

      <div className="stack-sm">
        <span className="label">Colore</span>
        <div className="swatches">
          {THEME_ACCENTS.map((k) => (
            <button key={k} type="button" className="swatch-btn" aria-pressed={accent === k} onClick={() => setAccent(k)}>
              <i style={{ background: resolveTheme({ bg, accent: k }).vars["acc-fill"] }} />
              {ACCENT_SETS[k].name}
            </button>
          ))}
          <label className="swatch-btn" aria-pressed={customOn} onClick={() => !customOn && setAccent(custom)}>
            <input
              type="color"
              value={custom}
              onChange={(e) => pickCustom(e.target.value)}
              aria-label="Scegli il tuo colore"
            />
            Il tuo colore
          </label>
        </div>
        {customOn && (
          <span className="muted">
            {theme.adjusted
              ? "Su questo fondo il tuo colore non si leggeva bene: l'app lo ha schiarito o scurito quanto basta."
              : "Su questo fondo il tuo colore si legge bene così com'è."}
          </span>
        )}
      </div>

      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "muted" : "error"}>
          {message.text}
        </p>
      )}
      <button type="button" className="btn" onClick={() => void save()} disabled={!dirty || busy}>
        {busy ? "Salvataggio…" : dirty ? "Salva aspetto" : "Aspetto salvato"}
      </button>
    </section>
  );
}
