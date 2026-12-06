"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { clearStoredTheme } from "@/modules/aspetto/boot";
import { Icon } from "@/modules/aspetto/icons";

export function LogoutButton() {
  const router = useRouter();
  async function logout() {
    await createClient().auth.signOut();
    // Il prossimo che entra da questo telefono non deve vedere i colori di chi e' uscito.
    clearStoredTheme();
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
