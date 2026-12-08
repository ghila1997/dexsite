"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { ClientFields, readClientForm } from "./client-fields";

type Props = {
  /** Sopralluogo "Da assegnare" da collegare al cliente appena creato. */
  assignTo?: string;
  /** Nome e indirizzo detti nel vocale. */
  defaults?: { name: string | null; address: string | null };
};

export function NewClientForm({ assignTo, defaults }: Props = {}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const read = readClientForm(e.currentTarget);
    if (!read.ok) return setError(read.error);

    setBusy(true);
    const supabase = createClient();
    const { data: created, error: clientError } = await supabase.from("clients").insert(read.data).select("id").single();
    if (clientError || !created) {
      setBusy(false);
      return setError("Impossibile salvare il cliente. Riprova.");
    }
    if (assignTo) {
      // I lavori: l'indirizzo detto nel vocale, altrimenti quello del cliente.
      const address = defaults?.address?.trim() || read.data.address;
      const { error: assignError } = await supabase.from("inspections").update({ client_id: created.id, address }).eq("id", assignTo);
      if (assignError) {
        setBusy(false);
        return setError("Cliente salvato, ma non collegato al sopralluogo. Assegnalo dal sopralluogo.");
      }
      router.replace(`/app/sopralluoghi/${assignTo}`);
      router.refresh();
      return;
    }
    router.replace(`/app/clienti/${created.id}`);
    router.refresh();
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <ClientFields values={{ name: defaults?.name, address: defaults?.address }} />
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button type="submit" className="btn" disabled={busy}>
        {busy ? "Salvataggio…" : "Salva cliente"}
      </button>
    </form>
  );
}
