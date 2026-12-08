"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { ActionMenu, type Action, type Confirm } from "@/modules/aspetto/action-pop";
import { forgetPending } from "@/modules/audio/forget";
import { pendingCount } from "@/modules/audio/sync";
import { assignInspection } from "./assign-box";
import { deleteInspection, inspectionLines, reopenInspection, summarizeInspection } from "./remove";
import { loadPickData, SitePickerSheet, type PickData } from "./site-picker";

type Props = {
  inspectionId: string;
  closed: boolean;
  assigned: boolean;
  quoteSent: boolean;
  clientName: string | null;
  /** Dove tornare dopo l'eliminazione. */
  backHref: string;
};

export function reopenConfirm(inspectionId: string, quoteSent: boolean, clientName: string | null, done: () => void): Confirm {
  return {
    question: quoteSent ? `Il preventivo è già stato inviato${clientName ? ` a ${clientName}` : ""}` : "Riaprire il sopralluogo?",
    lines: quoteSent
      ? ["Riaprendo puoi aggiungere vocali e modificare le righe", "Se modifichi il preventivo, invialo di nuovo al cliente"]
      : ["Potrai aggiungere vocali e modificare le righe"],
    button: "Riapri",
    danger: false,
    run: async () => {
      await reopenInspection(createClient(), inspectionId);
      done();
    },
  };
}

/** Menu «⋯» del sopralluogo: Cambia cliente, Chiudi o Riapri, Elimina. */
export function InspectionMenu({ inspectionId, closed, assigned, quoteSent, clientName, backHref }: Props) {
  const router = useRouter();
  const [pick, setPick] = useState<PickData | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function openPicker() {
    setError(null);
    const d = await loadPickData();
    if (!d) return setError("Impossibile leggere i clienti. Riprova.");
    setPick(d);
  }

  async function closeInspection() {
    setError(null);
    // Un vocale ancora sul telefono arriverebbe su un sopralluogo chiuso.
    if ((await pendingCount(inspectionId)) > 0) return setError("Attendi l'invio di tutti i vocali prima di chiudere.");
    const { error: err } = await createClient()
      .from("inspections")
      .update({ status: "closed", closed_at: new Date().toISOString() })
      .eq("id", inspectionId);
    if (err) return setError("Impossibile chiudere il sopralluogo. Riprova.");
    router.refresh();
    // Il titolo del lavoro dall'AI, letto tutto il sopralluogo: arriva dopo qualche secondo.
    void fetch(`/api/inspections/${inspectionId}/title`, { method: "POST" })
      .then((r) => r.ok && router.refresh())
      .catch(() => {});
  }

  const actions: Action[] = [];
  if (assigned && !closed) actions.push({ key: "client", label: "Cambia cliente", hint: "Altro cliente o indirizzo", icon: "users", run: () => void openPicker() });
  if (assigned && !closed)
    actions.push({ key: "close", label: "Chiudi sopralluogo", hint: "Termina la registrazione e passa al preventivo", icon: "lock", run: () => void closeInspection() });
  if (closed)
    actions.push({
      key: "reopen",
      label: "Riapri sopralluogo",
      hint: "Per aggiungere vocali o modificare le righe",
      icon: "unlock",
      confirm: reopenConfirm(inspectionId, quoteSent, clientName, () => router.refresh()),
    });
  actions.push({
    key: "delete",
    label: "Elimina sopralluogo",
    hint: "Con vocali, righe e preventivo",
    icon: "trash",
    danger: true,
    confirm: {
      question: clientName ? `Eliminare il sopralluogo di ${clientName}?` : "Eliminare questo sopralluogo?",
      load: async () => inspectionLines(await summarizeInspection(createClient(), inspectionId)),
      button: "Elimina tutto",
      footnote: "Non si può annullare.",
      run: async () => {
        const gone = await deleteInspection(createClient(), inspectionId);
        await forgetPending(gone);
        router.replace(backHref);
        router.refresh();
      },
    },
  });

  return (
    <>
      <ActionMenu title="Sopralluogo" actions={actions} />
      {error && (
        <p role="alert" className="error menu-error">
          {error}
        </p>
      )}
      {pick && (
        <SitePickerSheet
          data={pick}
          title="Scegli il cliente"
          newClientHref={`/app/clienti/nuovo?assegna=${inspectionId}`}
          onClose={() => setPick(null)}
          onPick={async (siteId) => {
            const err = await assignInspection(inspectionId, siteId);
            if (err) return err;
            setPick(null);
            router.refresh();
            return null;
          }}
        />
      )}
    </>
  );
}
