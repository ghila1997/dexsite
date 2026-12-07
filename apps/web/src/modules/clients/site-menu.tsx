"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { ActionMenu } from "@/modules/aspetto/action-pop";
import { Sheet } from "@/modules/aspetto/sheet";
import { forgetPending } from "@/modules/audio/forget";
import { deleteSite, parentLines, summarizeSites } from "@/modules/stato/remove";

/** «⋯» accanto all'indirizzo nella scheda cliente: Modifica indirizzo, Elimina cantiere. */
export function SiteMenu({ site }: { site: { id: string; address: string } }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const address = String(new FormData(e.currentTarget).get("address") ?? "").trim();
    if (!address) return setError("L'indirizzo non può essere vuoto.");
    setBusy(true);
    const { data, error: err } = await createClient().from("sites").update({ address }).eq("id", site.id).select("id");
    setBusy(false);
    if (err || !data || data.length !== 1) return setError("Non riesco a salvare. Riprova.");
    setEditing(false);
    router.refresh();
  }

  return (
    <>
      <ActionMenu
        title={site.address}
        className="cb small-cb"
        actions={[
          { key: "edit", label: "Modifica indirizzo", icon: "edit", run: () => setEditing(true) },
          {
            key: "delete",
            label: "Elimina cantiere",
            hint: "Con i suoi sopralluoghi e vocali",
            icon: "trash",
            danger: true,
            confirm: {
              question: `Eliminare il cantiere in ${site.address}?`,
              load: async () => parentLines(await summarizeSites(createClient(), [site.id]), false),
              button: "Elimina tutto",
              footnote: "Non si può annullare.",
              run: async () => {
                await forgetPending(await deleteSite(createClient(), site.id));
                router.refresh();
              },
            },
          },
        ]}
      />
      {editing && (
        <Sheet title="Modifica indirizzo" onClose={() => setEditing(false)}>
          <form className="form" onSubmit={save} noValidate>
            <label>
              Indirizzo del cantiere
              <input name="address" defaultValue={site.address} autoComplete="street-address" />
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
        </Sheet>
      )}
    </>
  );
}
