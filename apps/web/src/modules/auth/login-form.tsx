"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { authErrorMessage } from "./messages";
import { codeSchema, emailSchema } from "./schema";

export function LoginForm() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendCode(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) return setError("Inserisci un'email valida.");
    setBusy(true);
    const { error: err } = await createClient().auth.signInWithOtp({
      email: parsed.data,
      options: { shouldCreateUser: true },
    });
    setBusy(false);
    if (err) return setError(authErrorMessage(err));
    setEmail(parsed.data);
    setStep("code");
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = codeSchema.safeParse(code);
    if (!parsed.success) return setError("Il codice ha 6 cifre.");
    setBusy(true);
    const { error: err } = await createClient().auth.verifyOtp({
      email,
      token: parsed.data,
      type: "email",
    });
    if (err) {
      setBusy(false);
      return setError(authErrorMessage(err));
    }
    router.replace("/app");
    router.refresh();
  }

  if (step === "email") {
    return (
      <form className="form" onSubmit={sendCode} noValidate>
        <label htmlFor="email">La tua email</label>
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
        {error && <p role="alert" className="error">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? "Invio…" : "Ricevi il codice"}</button>
      </form>
    );
  }

  return (
    <form className="form" onSubmit={verify} noValidate>
      <p>Ti abbiamo scritto a <strong>{email}</strong>. Inserisci il codice a 6 cifre.</p>
      <label htmlFor="code">Codice</label>
      <input
        id="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={8}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="123456"
        required
      />
      {error && <p role="alert" className="error">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? "Verifica…" : "Entra"}</button>
      <button
        type="button"
        className="link"
        onClick={() => {
          setStep("email");
          setCode("");
          setError(null);
        }}
      >
        Cambia email
      </button>
    </form>
  );
}
