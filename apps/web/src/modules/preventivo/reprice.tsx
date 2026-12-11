"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { createClient } from "@/lib/supabase/browser";
import { ConfirmButton } from "@/modules/aspetto/action-pop";
import type { currentPricingPatch } from "./settings";

/**
 * Un preventivo inviato tiene i prezzi del listino di quando e' uscito. Se poi il listino cambia,
 * qui l'artigiano sceglie se passare ai prezzi di oggi (poi lo rimanda al cliente).
 */
export function RepriceNotice({ quoteId, patch }: { quoteId: string; patch: ReturnType<typeof currentPricingPatch> }) {
  const refreshData = useRefreshData();
  return (
    <div className="stack-xs">
      <p className="muted">Prezzi del profilo modificati dopo l&apos;invio: questo preventivo mantiene quelli applicati all&apos;invio.</p>
      <ConfirmButton
        title="Prezzi aggiornati"
        className="link-btn"
        confirm={{
          question: "Applicare i prezzi aggiornati?",
          lines: ["Ricarico, tariffe e arrotondamento di Impostazioni › Tariffe e ricarichi", "I prezzi inseriti a mano sulle righe restano invariati", "Il cliente riceve i nuovi prezzi solo con un nuovo invio"],
          button: "Applica",
          danger: false,
          run: async () => {
            const { error } = await createClient().from("quotes").update(patch).eq("id", quoteId);
            if (error) throw new Error("Impossibile salvare. Riprova.");
            refreshData();
          },
        }}
      >
        Applica i prezzi aggiornati
      </ConfirmButton>
    </div>
  );
}
