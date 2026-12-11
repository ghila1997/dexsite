"use client";

import { useRefreshData } from "@/modules/memoria/refresh";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { ConfirmButton } from "@/modules/aspetto/action-pop";
import { forgetPending } from "@/modules/audio/forget";
import { clientLines, deleteClient, summarizeClient } from "@/modules/stato/remove";
import { ClientFields, readClientForm, type ClientValues } from "./client-fields";

type Props = { client: ClientValues & { id: string; name: string } };

/** Matita in alto nella scheda cliente: l'anagrafica in un pannello dal basso. */
export function EditClientButton({ client }: Props) {
  const router = useRouter();
  const refreshData = useRefreshData();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const read = readClientForm(e.currentTarget);
    if (!read.ok) return setError(read.error);
    setBusy(true);
    const { error: err } = await createClient().from("clients").update(read.data).eq("id", client.id);
    setBusy(false);
    if (err) return setError("Impossibile salvare. Riprova.");
    setOpen(false);
    refreshData();
  }

  return (
    <>
      <button type="button" className="cb" aria-label="Modifica cliente" onClick={() => setOpen(true)}>
        <Icon name="edit" />
      </button>
      {open && (
        <Sheet title="Modifica cliente" onClose={() => setOpen(false)}>
          <form className="form" onSubmit={save} noValidate>
            <ClientFields values={client} />
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button type="submit" className="btn" disabled={busy}>
              Salva
            </button>
          </form>
          {/* Lontano da Salva: si usa di rado e non deve capitare per sbaglio. */}
          <div className="sheet-danger-zone">
            <ConfirmButton
              title="Elimina cliente"
              className="link-danger"
              confirm={{
                question: `Eliminare ${client.name}?`,
                load: async () => clientLines(await summarizeClient(createClient(), client.id)),
                button: "Elimina tutto",
                footnote: "Non si può annullare.",
                run: async () => {
                  await forgetPending(await deleteClient(createClient(), client.id));
                  router.replace("/app/clienti");
                  refreshData();
                },
              }}
            >
              <Icon name="trash" size={18} /> Elimina cliente
            </ConfirmButton>
          </div>
        </Sheet>
      )}
    </>
  );
}
