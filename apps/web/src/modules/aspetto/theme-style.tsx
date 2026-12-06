import { createClient } from "@/lib/supabase/server";
import { parseBg, resolveTheme, themeCss } from "./theme";
import { ThemeSync } from "./theme-sync";

/**
 * Applica l'aspetto scelto dall'artigiano a tutta l'area dell'app, gia' nell'HTML che arriva dal server.
 * Senza profilo (o se le colonne mancano) restano i colori predefiniti del layout principale.
 */
export async function ThemeStyle() {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("theme_bg, theme_accent").maybeSingle();
  if (!data) return null;
  const theme = resolveTheme({ bg: parseBg(data.theme_bg), accent: data.theme_accent });
  const css = themeCss(theme);
  return (
    <>
      {/* I valori arrivano solo da resolveTheme (nomi e #rrggbb controllati): nessun testo libero. */}
      <style>{`:root{${css}}`}</style>
      <ThemeSync css={css} themeColor={theme.themeColor} />
    </>
  );
}
