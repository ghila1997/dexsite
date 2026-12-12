"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { clearStoredTheme } from "@/modules/aspetto/boot";
import { Icon } from "@/modules/aspetto/icons";
import { idbBackend } from "@/modules/memoria/idb-backend";
import { clearOfflinePages } from "@/modules/memoria/offline";

export function LogoutButton() {
  const router = useRouter();
  async function logout() {
    await createClient().auth.signOut();
    // Il prossimo che entra da questo telefono non deve vedere i colori di chi e' uscito.
    clearStoredTheme();
    // ...ne' i suoi dati salvati nel telefono.
    await idbBackend.del().catch(() => undefined);
    // ...ne' le sue schermate salvate per aprire l'app senza rete.
    await clearOfflinePages().catch(() => undefined);
    document.documentElement.removeAttribute("style");
    router.replace("/login");
    router.refresh();
  }
  return (
    <button type="button" className="btn ghost" onClick={logout}>
      <Icon name="logout" /> Esci
    </button>
  );
}
