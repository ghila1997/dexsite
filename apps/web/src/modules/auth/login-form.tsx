"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { NoticeBox, PasswordField, ResendButton } from "./auth-bits";
import { hashHasLinkError, noticeFor } from "./callback";
import { authErrorMessage } from "./messages";
import { isReturning } from "./returning";
import { emailSchema, passwordSchema } from "./schema";

const noSubscribe = () => () => {};

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  // Alcuni link portano l'errore dopo il # (il server non lo vede): stesso messaggio del link scaduto.
  const hashError = useSyncExternalStore(
    noSubscribe,
    () => hashHasLinkError(window.location.hash),
    () => false,
  );
  const notice = noticeFor(hashError ? "link-scaduto" : params.get("avviso"));
  const returning = useSyncExternalStore(noSubscribe, isReturning, () => false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setUnconfirmed(false);

    const parsedEmail = emailSchema.safeParse(email);
    if (!parsedEmail.success) return setError("Inserisci un'email valida.");
    const parsedPassword = passwordSchema.safeParse(password);
    if (!parsedPassword.success) return setError("La password deve avere almeno 8 caratteri.");

    setBusy(true);
    const { error: err } = await createClient().auth.signInWithPassword({
      email: parsedEmail.data,
      password: parsedPassword.data,
    });
    if (err) {
      setBusy(false);
      setUnconfirmed(err.code === "email_not_confirmed");
      return setError(authErrorMessage(err));
    }
    router.replace("/app");
    router.refresh();
  }

  return (
    <>
      <form className="form auth-card" onSubmit={submit} noValidate>
        <h2>{returning ? "Bentornato" : "Accedi"}</h2>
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
        <PasswordField
          id="password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          placeholder="La tua password"
        />
        <Link className="auth-forgot" href="/password-dimenticata">
          Password dimenticata?
        </Link>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {(unconfirmed || notice?.offerResend) && <ResendButton email={email} />}
        <button type="submit" disabled={busy}>
          {busy ? "Accesso…" : "Accedi"}
        </button>
      </form>
      <div className="auth-sep">
        <span>Nuovo su Dexsite?</span>
      </div>
      <Link className="btn auth-outline" href="/registrati">
        Crea un account
      </Link>
    </>
  );
}
