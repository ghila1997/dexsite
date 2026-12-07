"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";
import { ConfirmButton } from "@/modules/aspetto/action-pop";
import { forgetPending } from "@/modules/audio/forget";
import { deleteClient, parentLines, summarizeClient } from "@/modules/stato/remove";
import { clientFormSchema } from "./schema";

type Props = { client: { id: string; name: string; phone: string | null; email: string | null; notes: string | null } };

const editSchema = clientFormSchema.omit({ address: true });

/** Matita in alto nella scheda cliente: nome, telefono, email e note in un pannello dal basso. */
export function EditClientButton({ client }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const parsed = editSchema.safeParse(Object.fromEntries(["name", "phone", "email", "notes"].map((k) => [k, String(f.get(k) ?? "")])));
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      return setError(field === "email" ? "L'email non sembra corretta." : "Il nome non può essere vuoto.");
    }
    setBusy(true);
    const { error: err } = await createClient().from("clients").update(parsed.data).eq("id", client.id);
    setBusy(false);
    if (err) return setError("Non riesco a salvare. Riprova.");
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button type="button" className="cb" aria-label="Modifica cliente" onClick={() => setOpen(true)}>
        <Icon name="edit" />
      </button>
      {open && (
        <Sheet title="Modifica cliente" onClose={() => setOpen(false)}>
          <form className="form" onSubmit={save} noValidate>
            <label>
              Nome
              <input name="name" defaultValue={client.name} autoComplete="name" />
            </label>
            <div className="fields">
              <label>
                Telefono
                <input name="phone" defaultValue={client.phone ?? ""} inputMode="tel" autoComplete="tel" />
              </label>
              <label>
                Email
                <input name="email" defaultValue={client.email ?? ""} inputMode="email" autoComplete="email" />
              </label>
            </div>
            <label>
              Note
              <textarea name="notes" rows={3} defaultValue={client.notes ?? ""} placeholder="Orari, accesso, preferenze…" />
            </label>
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
                load: async () => parentLines(await summarizeClient(createClient(), client.id), true),
                button: "Elimina tutto",
                footnote: "Non si può annullare.",
                run: async () => {
                  await forgetPending(await deleteClient(createClient(), client.id));
                  router.replace("/app/clienti");
                  router.refresh();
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
