"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { callbackUrl, PasswordField, ResendButton } from "./auth-bits";
import { authErrorMessage } from "./messages";
import { signupError, signupSchema } from "./schema";

export function SignupForm() {
  const router = useRouter();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const input = { firstName, lastName, businessName, phone, email, password, terms };
    const invalid = signupError(input);
    if (invalid) return setError(invalid);
    const data = signupSchema.parse(input);

    setBusy(true);
    const { data: res, error: err } = await createClient().auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        emailRedirectTo: callbackUrl(),
        // Il trigger handle_new_user li copia nei dati dell'impresa.
        data: {
          first_name: data.firstName,
          last_name: data.lastName,
          business_name: data.businessName,
          phone: data.phone,
          terms_accepted: "true",
        },
      },
    });
    setBusy(false);
    if (err) return setError(authErrorMessage(err));
    // Email gia' registrata e confermata: Supabase non lo dice, ma l'utente torna senza identita'.
    if (res.user && res.user.identities?.length === 0) {
      return setError("Esiste già un account con questa email. Prova ad accedere.");
    }
    if (res.session) {
      router.replace("/app");
      router.refresh();
      return;
    }
    setSentTo(data.email);
  }

  if (sentTo) {
    return (
      <div className="form auth-card">
        <h2>Controlla la posta</h2>
        <p>
          Ti abbiamo mandato un link a <strong>{sentTo}</strong>. Aprilo per confermare l&apos;indirizzo: se lo apri su
          questo telefono entri subito.
        </p>
        <p className="muted">Non arriva? Guarda nello spam, oppure fattelo rimandare.</p>
        <ResendButton email={sentTo} />
        <button type="button" className="link" onClick={() => setSentTo(null)}>
          Email sbagliata? Correggila
        </button>
      </div>
    );
  }

  return (
    <>
      <form className="form auth-card" onSubmit={submit} noValidate>
        <div className="fields">
          <label htmlFor="first-name">
            Nome
            <input
              id="first-name"
              autoComplete="given-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Marco"
              maxLength={40}
              required
            />
          </label>
          <label htmlFor="last-name">
            Cognome
            <input
              id="last-name"
              autoComplete="family-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Rossi"
              maxLength={60}
              required
            />
          </label>
        </div>
        <label htmlFor="business">
          Nome dell&apos;impresa
          <input
            id="business"
            autoComplete="organization"
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="Es. Rossi Tinteggiature"
            maxLength={100}
            required
          />
        </label>
        <label htmlFor="phone">
          <span>
            Telefono <span className="auth-opt">· facoltativo</span>
          </span>
          <input
            id="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="333 123 4567"
            maxLength={40}
          />
        </label>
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
          autoComplete="new-password"
          placeholder="Almeno 8 caratteri"
        />
        <label className="check auth-terms" htmlFor="terms">
          <input id="terms" type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
          <span>
            Accetto la{" "}
            <Link href="/privacy" target="_blank">
              privacy
            </Link>{" "}
            e le{" "}
            <Link href="/condizioni" target="_blank">
              condizioni d&apos;uso
            </Link>
          </span>
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy}>
          {busy ? "Creazione…" : "Crea account"}
        </button>
        <p className="muted auth-small">Ti mandiamo un&apos;email per confermare l&apos;indirizzo.</p>
      </form>
      <p className="auth-switch">
        Hai già un account? <Link href="/login">Accedi</Link>
      </p>
    </>
  );
}
