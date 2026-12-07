"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { clientFormSchema } from "./schema";

type Props = {
  /** Sopralluogo "Da assegnare" da collegare al cantiere appena creato. */
  assignTo?: string;
  defaults?: { name: string | null; address: string | null };
};

export function NewClientForm({ assignTo, defaults }: Props = {}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const data = new FormData(e.currentTarget);
    const parsed = clientFormSchema.safeParse({
      name: data.get("name") ?? "",
      phone: data.get("phone") ?? "",
      email: data.get("email") ?? "",
      notes: data.get("notes") ?? "",
      address: data.get("address") ?? "",
    });
    if (!parsed.success) {
      const fields = new Set(parsed.error.issues.map((i) => String(i.path[0])));
      if (fields.has("name")) return setError("Il nome è obbligatorio.");
      if (fields.has("address")) return setError("L'indirizzo del cantiere è obbligatorio.");
      if (fields.has("email")) return setError("L'email non è valida.");
      return setError("Controlla i dati inseriti.");
    }
    const { address, ...client } = parsed.data;

    setBusy(true);
    const supabase = createClient();
    const { data: created, error: clientError } = await supabase.from("clients").insert(client).select("id").single();
    if (clientError || !created) {
      setBusy(false);
      return setError("Impossibile salvare il cliente. Riprova.");
    }
    const { data: site, error: siteError } = await supabase.from("sites").insert({ client_id: created.id, address }).select("id").single();
    if (siteError || !site) {
      setBusy(false);
      return setError("Cliente salvato, ma il cantiere no. Aggiungilo dalla scheda del cliente.");
    }
    if (assignTo) {
      const { error: assignError } = await supabase.from("inspections").update({ site_id: site.id }).eq("id", assignTo);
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
      <label htmlFor="name">Nome cliente</label>
      <input id="name" name="name" autoComplete="off" required defaultValue={defaults?.name ?? ""} />
      <label htmlFor="address">Indirizzo del cantiere</label>
      <input id="address" name="address" autoComplete="off" required defaultValue={defaults?.address ?? ""} />
      <label htmlFor="phone">Telefono (facoltativo)</label>
      <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="off" />
      <label htmlFor="email">Email (facoltativa)</label>
      <input id="email" name="email" type="email" inputMode="email" autoComplete="off" />
      <label htmlFor="notes">Note (facoltative)</label>
      <input id="notes" name="notes" autoComplete="off" />
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy}>
        {busy ? "Salvataggio…" : "Salva cliente"}
      </button>
    </form>
  );
}
