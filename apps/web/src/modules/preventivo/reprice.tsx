"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { ConfirmButton } from "@/modules/aspetto/action-pop";
import type { currentPricingPatch } from "./settings";

/**
 * Un preventivo inviato tiene i prezzi del listino di quando e' uscito. Se poi il listino cambia,
 * qui l'artigiano sceglie se passare ai prezzi di oggi (poi lo rimanda al cliente).
 */
export function RepriceNotice({ quoteId, patch }: { quoteId: string; patch: ReturnType<typeof currentPricingPatch> }) {
  const router = useRouter();
  return (
    <div className="stack-xs">
      <p className="muted">Hai cambiato i prezzi del listino dopo l&apos;invio: questo preventivo tiene quelli di allora.</p>
      <ConfirmButton
        title="Prezzi di oggi"
        className="link-btn"
        confirm={{
          question: "Usare i prezzi di oggi?",
          lines: ["Ricarico, tariffe e arrotondamento di Tu › Prezzi", "I prezzi scritti a mano sulle righe non cambiano", "Il cliente vede i nuovi prezzi solo se glielo rimandi"],
          button: "Usa i prezzi di oggi",
          danger: false,
          run: async () => {
            const { error } = await createClient().from("quotes").update(patch).eq("id", quoteId);
            if (error) throw new Error("Non riesco a salvare. Riprova.");
            router.refresh();
          },
        }}
      >
        Usa i prezzi di oggi
      </ConfirmButton>
    </div>
  );
}
