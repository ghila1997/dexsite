"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { ConfirmButton } from "@/modules/aspetto/action-pop";
import { Icon } from "@/modules/aspetto/icons";
import { reopenConfirm } from "./inspection-menu";

/** In cima a "Lavori" quando il preventivo e' bloccato: perche' non si tocca e il gesto per sbloccarlo. */
export function LockedNotice({ inspectionId, quoteSent, clientName }: { inspectionId: string; quoteSent: boolean; clientName: string | null }) {
  const refreshData = useRefreshData();
  return (
    <div className="tile locked-note">
      <span className="locked-t">
        <Icon name="lock" size={18} />
        {quoteSent ? "Bloccato dopo l'invio: il cliente ha questa versione." : "Preventivo bloccato."}
      </span>
      <ConfirmButton title="Preventivo bloccato" className="btn small ghost" confirm={reopenConfirm(inspectionId, quoteSent, clientName, () => refreshData())}>
        Modifica
      </ConfirmButton>
    </div>
  );
}
