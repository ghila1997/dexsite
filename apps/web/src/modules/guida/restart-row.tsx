"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";

/** Impostazioni › "Rivedi la guida": riparte dal benvenuto in Home (il layout rilegge il passo dal profilo). */
export function RestartGuideRow({ ownerId }: { ownerId: string }) {
  const router = useRouter();
  const refreshData = useRefreshData();
  const [busy, setBusy] = useState(false);

  async function restart() {
    setBusy(true);
    await createClient().from("profiles").update({ guide_step: "welcome" }).eq("owner_id", ownerId);
    router.push("/app");
    refreshData();
  }

  return (
    <li>
      <button type="button" className="row-open" onClick={() => void restart()} disabled={busy}>
        <span className="set-ico" aria-hidden="true">
          <Icon name="mic" size={18} />
        </span>
        <span className="row-text">
          <span className="row-title">Rivedi la guida</span>
          <span className="row-sub">Il primo preventivo, passo per passo</span>
        </span>
        <Icon name="next" />
      </button>
    </li>
  );
}
