"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { PasswordField } from "./auth-bits";
import { authErrorMessage } from "./messages";
import { passwordSchema } from "./schema";

/** Dopo il link della email: la sessione c'e' gia', si sceglie la password nuova. */
export function NewPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) return setError("La password deve avere almeno 8 caratteri.");
    setBusy(true);
    const { error: err } = await createClient().auth.updateUser({ password: parsed.data });
    if (err) {
      setBusy(false);
      return setError(authErrorMessage(err));
    }
    router.replace("/app");
    router.refresh();
  }

  return (
    <form className="form auth-card" onSubmit={submit} noValidate>
      <PasswordField
        id="password"
        label="Nuova password"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        placeholder="Almeno 8 caratteri"
      />
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy}>
        {busy ? "Salvataggio…" : "Salva ed entra"}
      </button>
    </form>
  );
}
