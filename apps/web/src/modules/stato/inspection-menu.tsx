"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { ActionMenu, ConfirmButton, type Action, type Confirm } from "@/modules/aspetto/action-pop";
import { Icon } from "@/modules/aspetto/icons";
import { forgetPending } from "@/modules/audio/forget";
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

function reopenConfirm(inspectionId: string, quoteSent: boolean, clientName: string | null, done: () => void): Confirm {
  return {
    question: quoteSent ? `Il preventivo è già stato inviato${clientName ? ` a ${clientName}` : ""}` : "Riaprire il sopralluogo?",
    lines: quoteSent
      ? ["Riaprendo puoi aggiungere vocali e cambiare le voci", "Se cambi il preventivo, ricordati di rimandarlo"]
      : ["Potrai aggiungere vocali e cambiare le voci"],
    button: "Riapri",
    danger: false,
    run: async () => {
      await reopenInspection(createClient(), inspectionId);
      done();
    },
  };
}

/** Menu «⋯» del sopralluogo: Cambia cliente, Riapri, Elimina. */
export function InspectionMenu({ inspectionId, closed, assigned, quoteSent, clientName, backHref }: Props) {
  const router = useRouter();
  const [pick, setPick] = useState<PickData | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function openPicker() {
    setError(null);
    const d = await loadPickData();
    if (!d) return setError("Non riesco a leggere i clienti. Riprova.");
    setPick(d);
  }

  const actions: Action[] = [];
  if (assigned && !closed) actions.push({ key: "client", label: "Cambia cliente", hint: "Un altro cliente o indirizzo", icon: "users", run: () => void openPicker() });
  if (closed)
    actions.push({
      key: "reopen",
      label: "Riapri sopralluogo",
      hint: "Per aggiungere vocali o cambiare voci",
      icon: "unlock",
      confirm: reopenConfirm(inspectionId, quoteSent, clientName, () => router.refresh()),
    });
  actions.push({
    key: "delete",
    label: "Elimina sopralluogo",
    hint: "Con vocali, voci e preventivo",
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
          title="Di chi è?"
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

/** Riga in cima a un sopralluogo chiuso, con «Riapri». */
export function ClosedBanner({ inspectionId, closedAt, quoteSent, clientName }: { inspectionId: string; closedAt: string | null; quoteSent: boolean; clientName: string | null }) {
  const router = useRouter();
  const day = closedAt ? new Date(closedAt).toLocaleDateString("it-IT", { day: "numeric", month: "short" }) : null;
  return (
    <section className="tile closed-banner" aria-label="Sopralluogo chiuso">
      <span className="action-ico">
        <Icon name="lock" size={18} />
      </span>
      <span className="closed-t">
        <b>{day ? `Chiuso il ${day}` : "Chiuso"}</b>
        <span className="muted">Non accetta più vocali</span>
      </span>
      <ConfirmButton title="Riapri sopralluogo" className="btn small ghost" confirm={reopenConfirm(inspectionId, quoteSent, clientName, () => router.refresh())}>
        Riapri
      </ConfirmButton>
    </section>
  );
}
