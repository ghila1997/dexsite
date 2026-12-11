"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Sheet } from "@/modules/aspetto/sheet";
import { createClient } from "@/lib/supabase/browser";
import { ActionMenu, type Action, type Confirm } from "@/modules/aspetto/action-pop";
import { forgetPending } from "@/modules/audio/forget";
import { assignInspection } from "./assign";
import { deleteInspection, inspectionLines, reopenInspection, summarizeInspection } from "./remove";
import { AddressForm } from "./address-form";
import { ClientPickerSheet, loadPickData } from "./client-picker";
import { locationColumns, type Coords } from "./location";
import { addressChoices, type PickClient } from "./pick";

type Props = {
  inspectionId: string;
  closed: boolean;
  /** Il cliente assegnato, se c'e'. */
  clientId: string | null;
  address: string | null;
  coords: Coords | null;
  quoteSent: boolean;
  clientName: string | null;
  /** Dove tornare dopo l'eliminazione. */
  backHref: string;
};

export function reopenConfirm(inspectionId: string, quoteSent: boolean, clientName: string | null, done: () => void): Confirm {
  return {
    question: quoteSent ? `${clientName ?? "Il cliente"} ha già questo preventivo. Modificarlo?` : "Modificare il preventivo?",
    lines: quoteSent
      ? ["Potrai cambiare righe, prezzi e opzioni e aggiungere vocali", "Dopo le modifiche invialo di nuovo: si blocca da solo"]
      : ["Potrai cambiare righe, prezzi e opzioni e aggiungere vocali"],
    button: "Modifica",
    danger: false,
    run: async () => {
      await reopenInspection(createClient(), inspectionId);
      done();
    },
  };
}

/** Menu «⋯» del sopralluogo: Cambia cliente (se modificabile), Modifica il preventivo (se bloccato), Elimina. */
export function InspectionMenu({ inspectionId, closed, clientId, address, coords, quoteSent, clientName, backHref }: Props) {
  const router = useRouter();
  const refreshData = useRefreshData();
  const [pick, setPick] = useState<{ step: "client" | "address"; clients: PickClient[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open(step: "client" | "address") {
    setError(null);
    const d = await loadPickData();
    if (!d) return setError("Impossibile leggere i clienti. Riprova.");
    setPick({ step, clients: d });
  }

  async function assign(id: string, value: string | null, point: Coords | null = null): Promise<string | null> {
    const err = await assignInspection(inspectionId, id, value, point);
    if (err) return err;
    setPick(null);
    refreshData();
    return null;
  }

  async function saveAddress(value: string | null, point: Coords | null) {
    setBusy(true);
    let err: string | null;
    if (clientId) err = await assign(clientId, value, point);
    else {
      // Ancora senza cliente: si cambia solo il posto.
      const { data, error: e } = await createClient().from("inspections").update({ address: value, ...locationColumns(point) }).eq("id", inspectionId).select("id");
      err = e || !data || data.length === 0 ? "Impossibile salvare l'indirizzo. Riprova." : null;
      if (!err) {
        setPick(null);
        refreshData();
      }
    }
    setBusy(false);
    if (err) setError(err);
  }

  const current = pick?.clients.find((c) => c.id === clientId) ?? null;
  const actions: Action[] = [];
  if (!closed && (clientId || address)) {
    actions.push({ key: "address", label: "Cambia indirizzo", hint: address ?? "Indirizzo dei lavori", icon: "pin", run: () => void open("address") });
  }
  if (clientId && !closed) {
    actions.push({ key: "client", label: "Cambia cliente", hint: "Lo stesso sopralluogo a un altro cliente", icon: "users", run: () => void open("client") });
  }
  if (closed)
    actions.push({
      key: "reopen",
      label: "Modifica il preventivo",
      hint: "Sblocca righe, prezzi e vocali",
      icon: "unlock",
      confirm: reopenConfirm(inspectionId, quoteSent, clientName, () => refreshData()),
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
        refreshData();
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
      {pick?.step === "client" && (
        <ClientPickerSheet
          clients={pick.clients}
          newClientHref={`/app/clienti/nuovo?assegna=${inspectionId}`}
          onClose={() => setPick(null)}
          onPick={assign}
        />
      )}
      {pick?.step === "address" && (
        <Sheet title="Cambia indirizzo" onClose={() => setPick(null)}>
          <h2>Cambia indirizzo</h2>
          <AddressForm
            initial={address ?? ""}
            initialCoords={coords}
            choices={current ? addressChoices(current) : []}
            busy={busy}
            submitLabel="Salva"
            onSubmit={(v, p) => void saveAddress(v, p)}
          />
        </Sheet>
      )}
    </>
  );
}
