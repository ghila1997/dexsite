"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";

export function AddSiteForm({ clientId }: { clientId: string }) {
  const router = useRouter();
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
    router.refresh();
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <label htmlFor="new-address">Nuovo cantiere</label>
      <input
        id="new-address"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        placeholder="Indirizzo"
        autoComplete="off"
      />
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button type="submit" className="secondary" disabled={busy}>
        {busy ? "Salvataggio…" : "Aggiungi cantiere"}
      </button>
    </form>
  );
}
