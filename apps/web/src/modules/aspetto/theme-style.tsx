import { createClient } from "@/lib/supabase/server";
import { parseBg, resolveTheme, themeCss } from "./theme";
import { ThemeSync } from "./theme-sync";

/**
 * Applica il tema scelto dall'artigiano (Grafite o Chiaro) a tutta l'area dell'app, gia' nell'HTML che arriva dal server.
 * Senza profilo (o se le colonne mancano) restano i colori predefiniti del layout principale.
 */
export async function ThemeStyle() {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("theme_bg").maybeSingle();
  if (!data) return null;
  const theme = resolveTheme(parseBg(data.theme_bg));
  const css = themeCss(theme);
  return (
    <>
      {/* I valori arrivano solo da resolveTheme (nomi controllati): nessun testo libero. */}
      <style>{`:root{${css}}`}</style>
      <ThemeSync bg={theme.bg} css={css} themeColor={theme.themeColor} />
    </>
  );
}
