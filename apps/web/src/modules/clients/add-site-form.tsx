"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Icon } from "@/modules/aspetto/icons";
import { Sheet } from "@/modules/aspetto/sheet";

/** "+ Aggiungi un altro cantiere": un link discreto che apre un pannello con l'indirizzo. */
export function AddSiteForm({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const value = address.trim();
    if (!value) return setError("Inserisci l'indirizzo.");
    setBusy(true);
    const { error: err } = await createClient().from("sites").insert({ client_id: clientId, address: value });
    setBusy(false);
    if (err) return setError("Non riesco a salvare il cantiere. Riprova.");
    setAddress("");
    setOpen(false);
    router.refresh();
  }

  return (
    <>
      <button type="button" className="link-btn" onClick={() => setOpen(true)}>
        <Icon name="plus" size={18} /> Aggiungi un altro cantiere
      </button>
      {open && (
        <Sheet title="Nuovo cantiere" onClose={() => setOpen(false)}>
          <form className="form" onSubmit={submit} noValidate>
            <label>
              Indirizzo del nuovo cantiere
              <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Via, numero, città" autoComplete="street-address" />
            </label>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button type="submit" className="btn" disabled={busy}>
              {busy ? "Salvataggio…" : "Aggiungi cantiere"}
            </button>
          </form>
        </Sheet>
      )}
    </>
  );
}
