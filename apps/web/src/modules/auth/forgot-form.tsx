"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { callbackUrl, NoticeBox } from "./auth-bits";
import { NEW_PASSWORD_PATH, noticeFor } from "./callback";
import { authErrorMessage } from "./messages";
import { emailSchema } from "./schema";

/** Chiede il link per scegliere una nuova password. */
export function ForgotForm() {
  const params = useSearchParams();
  const notice = noticeFor(params.get("avviso"));
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) return setError("Inserisci un'email valida.");
    setBusy(true);
    const { error: err } = await createClient().auth.resetPasswordForEmail(parsed.data, {
      redirectTo: callbackUrl(NEW_PASSWORD_PATH),
    });
    setBusy(false);
    if (err) return setError(authErrorMessage(err));
    setSent(true);
  }

  if (sent) {
    return (
      <div className="form auth-card">
        <h2>Controlla la posta</h2>
        <p>
          Se <strong>{email.trim().toLowerCase()}</strong> ha un account, ti arriva un link per scegliere la nuova
          password. Aprilo su questo telefono.
        </p>
        <button type="button" className="link" onClick={() => setSent(false)}>
          Non è arrivata? Riprova
        </button>
      </div>
    );
  }

  return (
    <form className="form auth-card" onSubmit={submit} noValidate>
      {notice && <NoticeBox notice={notice} />}
      <label htmlFor="email">
        Email
        <input
          id="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nome@esempio.it"
          required
        />
      </label>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy}>
        {busy ? "Invio…" : "Mandami il link"}
      </button>
    </form>
  );
}
