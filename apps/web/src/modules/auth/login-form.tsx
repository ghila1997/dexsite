"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { authErrorMessage } from "./messages";
import { emailSchema, passwordSchema } from "./schema";

type Mode = "login" | "signup";

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const parsedEmail = emailSchema.safeParse(email);
    if (!parsedEmail.success) return setError("Inserisci un'email valida.");
    const parsedPassword = passwordSchema.safeParse(password);
    if (!parsedPassword.success) return setError("La password deve avere almeno 8 caratteri.");

    setBusy(true);
    const supabase = createClient();

    if (mode === "login") {
      const { error: err } = await supabase.auth.signInWithPassword({
        email: parsedEmail.data,
        password: parsedPassword.data,
      });
      if (err) {
        setBusy(false);
        return setError(authErrorMessage(err));
      }
    } else {
      const { data, error: err } = await supabase.auth.signUp({
        email: parsedEmail.data,
        password: parsedPassword.data,
      });
      if (err) {
        setBusy(false);
        return setError(authErrorMessage(err));
      }
      // Con "Conferma email" attiva su Supabase non c'e' ancora una sessione.
      if (!data.session) {
        setBusy(false);
        return setNotice("Account creato. Conferma l'indirizzo dal link che ti abbiamo inviato via email, poi accedi.");
      }
    }

    router.replace("/app");
    router.refresh();
  }

  const isLogin = mode === "login";

  return (
    <form className="form" onSubmit={submit} noValidate>
      <label htmlFor="email">Email</label>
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
      <label htmlFor="password">Password</label>
      <input
        id="password"
        type="password"
        autoComplete={isLogin ? "current-password" : "new-password"}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder={isLogin ? "La tua password" : "Almeno 8 caratteri"}
        required
      />
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <button type="submit" disabled={busy}>
        {busy ? "Attendere…" : isLogin ? "Accedi" : "Crea account"}
      </button>
      <button
        type="button"
        className="link"
        onClick={() => {
          setMode(isLogin ? "signup" : "login");
          setError(null);
          setNotice(null);
        }}
      >
        {isLogin ? "Non hai un account? Registrati" : "Hai già un account? Accedi"}
      </button>
    </form>
  );
}
